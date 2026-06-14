import { initializeApp, getApps } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

console.log(
  "Firebase Init - Project ID:", process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, 
  "API Key Length:", process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim().length,
  "API Key Shape:", process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim().substring(0, 5) + "..." + process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim().slice(-5)
);

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim(),
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim(),
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim(),
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim(),
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true
});

if (typeof window !== 'undefined') {
  enableIndexedDbPersistence(db).catch((err) => {
    if (err.code === 'failed-precondition') {
      console.warn('Firestore persistence failed-precondition (multiple tabs)');
    } else if (err.code === 'unimplemented') {
      console.warn('Firestore persistence unimplemented by browser');
    }
  });
}

export const storage = getStorage(app);
export default app;
