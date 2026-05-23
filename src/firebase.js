import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBrZLNmX22OwreRZkvYNTlWjCWayZa-P2E",
  authDomain: "aroma-restaurant-65b0d.firebaseapp.com",
  projectId: "aroma-restaurant-65b0d",
  storageBucket: "aroma-restaurant-65b0d.firebasestorage.app",
  messagingSenderId: "284919782539",
  appId: "1:284919782539:web:881d5bb18d5198f19b488e",
  measurementId: "G-DF3SVSXWYL"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
export const db = getFirestore(app);

// Initialize Analytics
export const analytics = typeof window !== "undefined" ? getAnalytics(app) : null;
