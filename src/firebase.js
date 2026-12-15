import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAC_WE3-1SnYlWscFwMSMfDTH_7znmMBNk",
  authDomain: "veritas-devocional.firebaseapp.com",
  projectId: "veritas-devocional",
  storageBucket: "veritas-devocional.firebasestorage.app",
  messagingSenderId: "521422634887",
  appId: "1:521422634887:web:6af8b7b7e31735e48a5d22",
  measurementId: "G-FXC0YFHXJK"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);