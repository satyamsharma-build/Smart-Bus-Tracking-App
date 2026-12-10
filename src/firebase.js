// =============================================
// FIREBASE CONFIGURATION FILE
// =============================================
// IMPORTANT: Replace the values below with YOUR
// Firebase project config from:
// Firebase Console → Project Settings → Your Apps → SDK setup
// =============================================

import { initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getDatabase } from "firebase/database"
import { getFirestore } from "firebase/firestore"

// 🔴 REPLACE THESE VALUES WITH YOUR FIREBASE CONFIG
const env = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {}

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || "AIzaSyAioJGZ8GOOJnpKHKrzKu0sE_W9A0RGQbg",
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || "bus-tracker-a375c.firebaseapp.com",
  databaseURL: env.VITE_FIREBASE_DATABASE_URL || "https://bus-tracker-a375c-default-rtdb.firebaseio.com",
  projectId: env.VITE_FIREBASE_PROJECT_ID || "bus-tracker-a375c",
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || "bus-tracker-a375c.firebasestorage.app",
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || "466471166818",
  appId: env.VITE_FIREBASE_APP_ID || "1:466471166818:web:8d622e02ada2866d57023b",
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || "G-M0F0T6BNDZ"
};

// Initialize Firebase app
const app = initializeApp(firebaseConfig)

// Firebase Auth instance
export const auth = getAuth(app)

// Firebase Realtime Database instance
export const db = getDatabase(app)

// Firebase Firestore instance
export const firestore = getFirestore(app)
export const dbFirestore = firestore
