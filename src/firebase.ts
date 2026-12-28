import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyBIogpmK6vZfmZrChUlkkkp6cqjocu4PXk",
  authDomain: "linvogram.firebaseapp.com",
  projectId: "linvogram",
  storageBucket: "linvogram.firebasestorage.app",
  messagingSenderId: "968714130102",
  appId: "1:968714130102:web:30315d8cfce70830838c17",
  measurementId: "G-T8HTQSLZVW"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);

// Backend URL for FamGateway & 6-digit Gmail OTP (we will fill this in at the end)
export const BACKEND_URL = '';
