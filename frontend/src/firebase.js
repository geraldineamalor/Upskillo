import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDD6QmGRcLUHW6jCQPzAPy_usrSq3D7mgc",
  authDomain: "upskillo-f945f.firebaseapp.com",
  projectId: "upskillo-f945f",
  storageBucket: "upskillo-f945f.firebasestorage.app",
  messagingSenderId: "818985540934",
  appId: "1:818985540934:web:1ee23f4f34541a6da19947"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db = getFirestore(app);
