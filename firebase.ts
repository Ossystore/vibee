
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyD-f-noEBzC1JVoKIYIjYAaozj5pNFGkbI",
  authDomain: "vybee-2c4bc.firebaseapp.com",
  projectId: "vybee-2c4bc",
  storageBucket: "vybee-2c4bc.firebasestorage.app",
  messagingSenderId: "726816287215",
  appId: "1:726816287215:web:81bfe119ca6363e40d6e1a"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
