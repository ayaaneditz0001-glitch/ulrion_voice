import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyDEEKuszfzr1CTk9OzszzhtIO8kWYqQujw',
  authDomain: 'ulrion-voice.firebaseapp.com',
  projectId: 'ulrion-voice',
  storageBucket: 'ulrion-voice.firebasestorage.app',
  messagingSenderId: '53395739419',
  appId: '1:53395739419:web:46195244bccf68be2cb9be',
  measurementId: 'G-R83F53ZYSP',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { onAuthStateChanged, signInWithPopup, signOut };
