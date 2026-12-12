import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../services/firebase';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(isFirebaseConfigured);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser && db) {
        try {
          const snap = await getDoc(doc(db, 'users', fbUser.uid));
          if (snap.exists()) {
            setProfile(snap.data());
          } else {
            const fallbackProfile = {
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.displayName || 'Researcher',
              institution: 'Independent Lab',
              role: 'researcher',
            };
            await setDoc(doc(db, 'users', fbUser.uid), {
              ...fallbackProfile,
              createdAt: serverTimestamp(),
            });
            setProfile(fallbackProfile);
          }
        } catch {
          setProfile({
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || 'Researcher',
            role: 'researcher',
          });
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  async function login(email, password) {
    if (!isFirebaseConfigured || !auth) {
      throw new Error('Firebase is not configured. Populate web/.env to enable authentication.');
    }
    const cred = await signInWithEmailAndPassword(auth, email, password);
    if (db) {
      await Promise.race([
        updateDoc(doc(db, 'users', cred.user.uid), { lastLoginAt: serverTimestamp() }).catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 4000)),
      ]);
    }
    return cred.user;
  }

  async function register({ email, password, displayName, institution }) {
    if (!isFirebaseConfigured || !auth || !db) {
      throw new Error('Firebase is not configured. Populate web/.env to enable registration.');
    }
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    const newProfile = {
      uid: cred.user.uid,
      email,
      displayName,
      institution: institution || 'Pharmaceutical Research Lab',
      role: 'researcher',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await Promise.race([
      setDoc(doc(db, 'users', cred.user.uid), newProfile).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    setProfile(newProfile);
    return cred.user;
  }

  async function logout() {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    setProfile(null);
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

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isFirebaseConfigured,
        isAdmin: profile?.role === 'admin',
        login,
        register,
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
