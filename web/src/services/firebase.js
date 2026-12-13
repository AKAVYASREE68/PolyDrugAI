import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const envVal = (key) => (import.meta.env[key] || '').trim();

const firebaseConfig = {
  apiKey: envVal('VITE_FIREBASE_API_KEY'),
  authDomain: envVal('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: envVal('VITE_FIREBASE_PROJECT_ID'),
  storageBucket: envVal('VITE_FIREBASE_STORAGE_BUCKET'),
  messagingSenderId: envVal('VITE_FIREBASE_MESSAGING_SENDER_ID'),
  appId: envVal('VITE_FIREBASE_APP_ID'),
  measurementId: envVal('VITE_FIREBASE_MEASUREMENT_ID'),
};

const REQUIRED_ENV_MAPPING = [
  ['VITE_FIREBASE_API_KEY', firebaseConfig.apiKey],
  ['VITE_FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
  ['VITE_FIREBASE_PROJECT_ID', firebaseConfig.projectId],
  ['VITE_FIREBASE_STORAGE_BUCKET', firebaseConfig.storageBucket],
  ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseConfig.messagingSenderId],
  ['VITE_FIREBASE_APP_ID', firebaseConfig.appId],
];

export const missingFirebaseEnvKeys = REQUIRED_ENV_MAPPING.filter(([, val]) => !val).map(
  ([key]) => key
);

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain
);

let app = null;
let auth = null;
let db = null;

if (isFirebaseConfigured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);
}

export { app, auth, db };
