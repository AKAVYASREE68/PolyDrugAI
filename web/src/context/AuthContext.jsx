import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';
import { setStoredGuestToken } from '../services/api';

const AuthContext = createContext(null);
const GUEST_MODE_KEY = 'pd-guest-mode';
const redirectResultPromises = new WeakMap();

const FIREBASE_AUTH_ERROR_MESSAGES = {
  'auth/popup-blocked':
    'Google sign-in popup was blocked by your browser. Please allow popups for this site or continue via redirect.',
  'auth/popup-closed-by-user':
    'Google sign-in popup was closed before completing authentication.',
  'auth/cancelled-popup-request':
    'Google sign-in request was cancelled because another sign-in attempt was already open. Please try again.',
  'auth/unauthorized-domain':
    'This domain is not authorized for Google Sign-In in Firebase Console (Authentication -> Settings -> Authorized domains).',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method. Sign in with your existing method first.',
  'auth/operation-not-allowed':
    'Google Sign-In is not enabled in Firebase Authentication Console.',
  'auth/operation-not-supported-in-this-environment':
    'Popup authentication is not supported in this browser environment.',
  'auth/network-request-failed':
    'Network error while contacting Firebase Authentication. Check your connection and try again.',
  'auth/too-many-requests':
    'Too many authentication attempts. Please wait a moment and try again.',
  'auth/user-disabled':
    'This researcher account has been disabled.',
};

export function formatFirebaseAuthError(err, fallback = 'Authentication failed.') {
  if (!err) return fallback;
  const code = typeof err.code === 'string' ? err.code : '';
  if (code && FIREBASE_AUTH_ERROR_MESSAGES[code]) {
    return `${FIREBASE_AUTH_ERROR_MESSAGES[code]} (${code})`;
  }
  const rawMessage = typeof err.message === 'string' ? err.message.trim() : '';
  if (code) {
    const clean = rawMessage
      .replace(/^Firebase:\s*/i, '')
      .replace(/\s*\(auth\/[^)]+\)\.?$/, '')
      .trim();
    return `${clean || fallback} (${code})`;
  }
  return rawMessage || fallback;
}

function getDeduplicatedRedirectResult(firebaseAuth) {
  if (!redirectResultPromises.has(firebaseAuth)) {
    redirectResultPromises.set(
      firebaseAuth,
      getRedirectResult(firebaseAuth).then(
        (result) => ({ status: 'fulfilled', result }),
        (error) => ({ status: 'rejected', error })
      )
    );
  }
  return redirectResultPromises.get(firebaseAuth);
}

async function ensureUserProfileDoc(fbUser, claims = {}) {
  const tokenAdmin = Boolean(claims?.admin === true || claims?.role === 'admin');
  if (!db) {
    return {
      uid: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || 'Researcher',
      institution: 'Pharmaceutical Research Lab',
      role: tokenAdmin ? 'admin' : 'researcher',
      tier: claims?.tier === 'pro' ? 'pro' : 'free',
    };
  }
  try {
    const ref = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data();
    }
    const newProfile = {
      uid: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || 'Researcher',
      institution: 'Independent Lab',
      role: 'researcher',
      tier: 'free',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    return newProfile;
  } catch {
    return {
      uid: fbUser.uid,
      email: fbUser.email || '',
      displayName: fbUser.displayName || 'Researcher',
      role: tokenAdmin ? 'admin' : 'researcher',
      tier: claims?.tier === 'pro' ? 'pro' : 'free',
    };
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [claimIsAdmin, setClaimIsAdmin] = useState(false);
  const [claimTier, setClaimTier] = useState('free');
  const [guestMode, setGuestMode] = useState(() => {
    try {
      return sessionStorage.getItem(GUEST_MODE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(isFirebaseConfigured);
  const [authError, setAuthError] = useState('');
  const [googleAuthPending, setGoogleAuthPending] = useState(false);
  const googleAuthInFlightRef = useRef(false);
  const lastPersistenceRef = useRef(null);

  const clearAuthError = useCallback(() => {
    setAuthError('');
  }, []);

  const configureAuthPersistence = useCallback(async (rememberMe = true) => {
    if (!isFirebaseConfigured || !auth) return;
    const mode = rememberMe ? 'local' : 'session';
    if (lastPersistenceRef.current === mode) return;
    lastPersistenceRef.current = mode;
    try {
      await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
    } catch {
      lastPersistenceRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    let active = true;

    // Deduplicate pending Google redirect resolution across StrictMode double-mounts and surface errors explicitly
    getDeduplicatedRedirectResult(auth).then(async (outcome) => {
      if (!active) return;
      if (outcome.status === 'rejected') {
        setAuthError(formatFirebaseAuthError(outcome.error, 'Google redirect sign-in failed.'));
        return;
      }
      const redirectUser = outcome.result?.user;
      if (redirectUser) {
        setAuthError('');
        setGuestMode(false);
        try {
          sessionStorage.removeItem(GUEST_MODE_KEY);
        } catch {
          // ignore
        }
        const userProf = await ensureUserProfileDoc(redirectUser);
        if (active) {
          setProfile(userProf);
        }
        if (db) {
          updateDoc(doc(db, 'users', redirectUser.uid), { lastLoginAt: serverTimestamp() }).catch(() => {});
        }
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      setUser(fbUser);
      if (fbUser) {
        setAuthError('');
        setGuestMode(false);
        try {
          sessionStorage.removeItem(GUEST_MODE_KEY);
        } catch {
          // ignore
        }
        let claims = {};
        try {
          const tokenRes = await fbUser.getIdTokenResult();
          claims = tokenRes?.claims || {};
        } catch {
          claims = {};
        }
        if (!active) return;
        const tokenAdmin = Boolean(claims?.admin === true || claims?.role === 'admin');
        setClaimIsAdmin(tokenAdmin);
        setClaimTier(claims?.tier === 'pro' ? 'pro' : 'free');
        const userProf = await ensureUserProfileDoc(fbUser, claims);
        if (active) {
          setProfile(userProf);
        }
      } else {
        setClaimIsAdmin(false);
        setClaimTier('free');
        setProfile(null);
      }
      if (active) {
        setLoading(false);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  async function login(email, password, rememberMe = true) {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase is not configured. Add VITE_FIREBASE_* keys to enable login.');
    }
    await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
    const cred = await signInWithEmailAndPassword(auth, email, password);
    setGuestMode(false);
    if (db) {
      await Promise.race([
        updateDoc(doc(db, 'users', cred.user.uid), { lastLoginAt: serverTimestamp() }).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    return cred.user;
  }

  async function loginWithGoogle() {
    if (!isFirebaseConfigured || !auth) {
      const msg = 'Firebase is not configured. Add VITE_FIREBASE_* keys to enable Google Sign-In.';
      setAuthError(msg);
      throw new Error(msg);
    }
    if (googleAuthInFlightRef.current) {
      return null;
    }
    googleAuthInFlightRef.current = true;
    setGoogleAuthPending(true);
    setAuthError('');

    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      // Call signInWithPopup synchronously from the click handler without awaiting setPersistence first
      const cred = await signInWithPopup(auth, provider);
      setGuestMode(false);
      const userProf = await ensureUserProfileDoc(cred.user);
      setProfile(userProf);
      if (db) {
        updateDoc(doc(db, 'users', cred.user.uid), { lastLoginAt: serverTimestamp() }).catch(() => {});
      }
      return cred.user;
    } catch (err) {
      if (err?.code === 'auth/popup-blocked' || err?.code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, provider);
          return null;
        } catch (redirectErr) {
          const message = formatFirebaseAuthError(redirectErr, 'Google redirect sign-in failed.');
          setAuthError(message);
          const wrapped = new Error(message);
          wrapped.code = redirectErr?.code;
          throw wrapped;
        }
      }
      const message = formatFirebaseAuthError(err, 'Google sign-in failed.');
      setAuthError(message);
      const wrapped = new Error(message);
      wrapped.code = err?.code;
      throw wrapped;
    } finally {
      googleAuthInFlightRef.current = false;
      setGoogleAuthPending(false);
    }
  }

  async function register({ email, password, displayName, institution }) {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error('Firebase is not configured. Populate web/.env or Netlify variables to enable registration.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    const newProfile = {
      uid: cred.user.uid,
      email,
      displayName,
      institution: institution || 'Pharmaceutical Research Lab',
      role: 'researcher',
      tier: 'free',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await Promise.race([
      setDoc(doc(db, 'users', cred.user.uid), newProfile).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    setGuestMode(false);
    setProfile(newProfile);
    return cred.user;
  }

  async function resetPassword(email) {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase is not configured. Password reset requires Firebase Auth.');
    }
    await sendPasswordResetEmail(auth, email.trim());
  }

  function enterGuestMode() {
    setGuestMode(true);
    try {
      sessionStorage.setItem(GUEST_MODE_KEY, 'true');
    } catch {
      // ignore
    }
  }

  function exitGuestMode() {
    setGuestMode(false);
    try {
      sessionStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore
    }
  }

  async function logout() {
    if (auth && user) {
      await signOut(auth);
    }
    setUser(null);
    setAuthError('');
    setClaimIsAdmin(false);
    setClaimTier('free');
    setProfile(null);
    setGuestMode(false);
    setStoredGuestToken('');
    try {
      sessionStorage.removeItem(GUEST_MODE_KEY);
    } catch {
      // ignore
    }
  }

  async function updateUserProfile(updates) {
    if (!user || !db) return;
    const safeUpdates = {
      displayName: updates.displayName,
      institution: updates.institution,
      specialization: updates.specialization || '',
    };
    await updateDoc(doc(db, 'users', user.uid), safeUpdates);
    setProfile((prev) => ({ ...prev, ...safeUpdates }));
  }

  const isAdmin = Boolean(claimIsAdmin || profile?.role === 'admin');
  const effectiveTier = user
    ? isAdmin
      ? 'admin'
      : claimTier === 'pro' || profile?.tier === 'pro'
      ? 'pro'
      : 'free'
    : 'guest';

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        googleAuthPending,
        clearAuthError,
        configureAuthPersistence,
        isFirebaseConfigured,
        isAdmin,
        effectiveTier,
        guestMode,
        login,
        loginWithGoogle,
        register,
        resetPassword,
        enterGuestMode,
        exitGuestMode,
        logout,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
