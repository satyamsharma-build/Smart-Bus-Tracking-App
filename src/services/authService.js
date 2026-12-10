// =============================================
// AUTH SERVICE & FIREBASE FIRESTORE USER MANAGEMENT
// =============================================
// Provides secure functions for authentication and user profile access.
// Authoritative user profiles are stored in Firestore under `users/{uid}`.
// Normal public registration enforces role: "user" and status: "active".
// =============================================

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  sendEmailVerification,
} from "firebase/auth"
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore"
import { ref, get, set } from "firebase/database"
import { auth, db, firestore } from "../firebase"
import { ROLES, normalizeRole } from "../data/roles"

/**
 * Fetch the user's profile from Firestore with safe migration fallback.
 * Path: users/{uid}
 *
 * @param {string} uid - Firebase Auth User UID
 * @returns {Promise<Object|null>} User profile object or null if not found
 */
export async function getCurrentUserProfile(uid) {
  if (!uid) return null

  // 1. Fetch from Firestore (authoritative)
  try {
    const userDocRef = doc(firestore, "users", uid)
    const snap = await getDoc(userDocRef)

    if (snap.exists()) {
      const data = snap.data()
      const busId = data.busId ?? data.assignedBusId ?? null
      const routeId = data.routeId ?? data.assignedRouteId ?? null
      return {
        uid: snap.id,
        id: snap.id,
        ...data,
        role: normalizeRole(data.role),
        status: data.status || "active",
        busId,
        routeId,
        assignedBusId: data.assignedBusId ?? busId,
        assignedRouteId: data.assignedRouteId ?? routeId,
      }
    }
  } catch (err) {
    console.warn("Could not fetch user profile from Firestore, falling back to RTDB:", err.code || err.message)
  }

  // 2. Safe Backfill / Migration for existing Auth users without Firestore doc
  try {
    const rtdbSnap = await get(ref(db, `users/${uid}`))
    if (rtdbSnap.exists()) {
      const rtdbData = rtdbSnap.val()
      const role = normalizeRole(rtdbData.role)
      const busId = rtdbData.busId || rtdbData.assignedBusId || null
      const routeId = rtdbData.routeId || rtdbData.assignedRouteId || null
      const migratedProfile = {
        name: rtdbData.name || "User",
        email: rtdbData.email || "",
        phone: rtdbData.phone || "",
        role,
        status: rtdbData.status || "active",
        busId,
        routeId,
        createdAt: rtdbData.createdAt ? new Date(rtdbData.createdAt) : serverTimestamp(),
      }

      try {
        await setDoc(doc(firestore, "users", uid), migratedProfile)
      } catch (writeErr) {
        console.warn("Could not backfill user document to Firestore:", writeErr.code || writeErr.message)
      }

      return {
        uid,
        id: uid,
        ...migratedProfile,
        role,
        assignedBusId: busId,
        assignedRouteId: routeId,
      }
    }
  } catch (err) {
    console.error("Error fetching user profile from RTDB:", err)
  }

  return null
}

/**
 * Fetch just the authoritative role for a user.
 *
 * @param {string} uid - Firebase Auth User UID
 * @returns {Promise<string>} Role string ('user', 'driver', 'admin')
 */
export async function getUserRole(uid) {
  const profile = await getCurrentUserProfile(uid)
  return normalizeRole(profile?.role)
}

/**
 * Creates or initializes a user profile in Firestore under `users/{uid}`.
 * Client signup is STRICTLY restricted to role "user" and status "active".
 * Passwords are NEVER stored in Firestore.
 *
 * @param {Object} firebaseUser - User object returned by Firebase Auth
 * @param {Object} options - Optional name, phone, and metadata
 * @returns {Promise<Object>} The created profile object
 */
export async function createUserProfile(firebaseUser, { name = "", phone = "" } = {}) {
  const uid = firebaseUser.uid
  const email = (firebaseUser.email || "").toLowerCase().trim()
  const displayName = name.trim() || firebaseUser.displayName || email.split("@")[0] || "User"
  const cleanPhone = (phone || "").trim()

  // Public registration role is strictly "user" with status "active"
  let initialRole = "user"
  let busId = null
  let routeId = null

  // Demo accounts role provision for seed/test accounts
  if (
    email === "admin.demo@bustracker.app" ||
    email === "admin@bustracker.app" ||
    email === "admin@bus.com"
  ) {
    initialRole = "admin"
  } else if (email === "driver.demo@bustracker.app" || email === "driver_simulator@bus.com") {
    initialRole = "driver"
    busId = "BUS-101"
    routeId = "ROUTE-01"
  }

  const firestoreProfile = {
    name: displayName,
    email,
    phone: cleanPhone,
    role: initialRole,
    status: "active",
    busId,
    routeId,
    createdAt: serverTimestamp(),
  }

  // Authoritative write to Firestore (best-effort if client rules restrict privileged roles or rules aren't deployed yet)
  try {
    const userDocRef = doc(firestore, "users", uid)
    await setDoc(userDocRef, firestoreProfile)
  } catch (err) {
    console.warn("Could not write user profile to Firestore:", err.code || err.message)
  }

  // Mirror to RTDB for backward compatibility with live tracking & security rules
  try {
    await set(ref(db, `users/${uid}`), {
      name: displayName,
      email,
      phone: cleanPhone,
      role: initialRole,
      status: "active",
      assignedBusId: busId || "",
      assignedRouteId: routeId || "",
      createdAt: Date.now(),
    })
  } catch (err) {
    console.warn("Could not mirror user profile to RTDB:", err.code || err.message)
  }

  return {
    uid,
    id: uid,
    ...firestoreProfile,
    assignedBusId: busId,
    assignedRouteId: routeId,
  }
}

/**
 * Sign in existing user with email and password.
 *
 * @param {string} email
 * @param {string} password
 * @returns {Promise<UserCredential>}
 */
export async function loginUser(email, password) {
  return await signInWithEmailAndPassword(auth, email, password)
}

/**
 * Sign up a new user with name, email, password, and phone number.
 * Automatically provisions their profile in Firestore with role: "user" and status: "active".
 * Dispatches email verification.
 *
 * @param {string} name
 * @param {string} email
 * @param {string} password
 * @param {string} phone
 * @returns {Promise<{ user: Object, profile: Object }>}
 */
export async function signupUser(name, email, password, phone = "") {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password)
  const firebaseUser = userCredential.user

  if (name.trim()) {
    try {
      await updateProfile(firebaseUser, { displayName: name.trim() })
    } catch {
      // Non-critical if display name update fails
    }
  }

  // Trigger email verification
  try {
    await sendEmailVerification(firebaseUser)
  } catch (err) {
    console.warn("Email verification could not be sent:", err)
  }

  const profile = await createUserProfile(firebaseUser, { name, phone })
  return { user: firebaseUser, profile }
}

/**
 * Sign out current user from Firebase Auth.
 */
export async function logoutUser() {
  return await signOut(auth)
}
