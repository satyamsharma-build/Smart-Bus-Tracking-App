/* eslint-disable react-refresh/only-export-components */
// =============================================
// AUTH CONTEXT & PROVIDER
// =============================================
// Firebase Auth handles login (email + password verification).
// ADMIN role is stored in and read from localStorage (key: bt_role_{uid}).
// Student / Driver / Staff roles come from Firebase Realtime Database.
// =============================================

import { createContext, useState, useEffect, useCallback, useRef } from "react"
import { onAuthStateChanged } from "firebase/auth"
import { auth } from "../firebase"
import {
  getCurrentUserProfile,
  createUserProfile,
  loginUser,
  signupUser,
  logoutUser,
} from "../services/authService"
import { ROLES, normalizeRole } from "../data/roles"

export const AuthContext = createContext(null)

// ── Admin emails that are always treated as admin ──────────────────────────
// Firebase Auth verifies the password; role comes from localStorage.
const ADMIN_EMAILS = [
  "admin.demo@bustracker.app",
  "admin@bustracker.app",
  "admin@bus.com",
]

// LocalStorage key helpers
const LS_ROLE_KEY = (uid) => `bt_role_${uid}`
const LS_PROFILE_KEY = (uid) => `bt_profile_${uid}`

function isAdminEmail(email) {
  return ADMIN_EMAILS.includes((email || "").toLowerCase().trim())
}

// ── Persist admin role to localStorage ────────────────────────────────────
function persistAdminLocally(uid, profileData) {
  try {
    localStorage.setItem(LS_ROLE_KEY(uid), ROLES.ADMIN)
    localStorage.setItem(LS_PROFILE_KEY(uid), JSON.stringify(profileData))
  } catch {
    // localStorage may be unavailable in some environments
  }
}

// ── Read role from localStorage ────────────────────────────────────────────
function getLocalRole(uid) {
  try {
    return localStorage.getItem(LS_ROLE_KEY(uid)) || null
  } catch {
    return null
  }
}

// ── Clear local role data on logout ───────────────────────────────────────
function clearLocalAuth(uid) {
  try {
    if (uid) {
      localStorage.removeItem(LS_ROLE_KEY(uid))
      localStorage.removeItem(LS_PROFILE_KEY(uid))
    }
    // Legacy key cleanup
    localStorage.removeItem("userRole")
  } catch {
    // ignore
  }
}

// ══════════════════════════════════════════════════════════════════════════
export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null)
  const [profile, setProfile] = useState(null)
  const [role, setRole]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState(null)
  const signupInProgressRef   = useRef(false)

  const loadUserProfile = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setUser(null)
      setProfile(null)
      setRole(null)
      setLoading(false)
      return
    }

    const uid = firebaseUser.uid
    const email = (firebaseUser.email || "").toLowerCase().trim()

    try {
      setUser(firebaseUser)

      // ── 1. ADMIN: role check and ensure profile exists ────────────────
      if (isAdminEmail(email)) {
        let adminProfile = null
        try {
          adminProfile = await getCurrentUserProfile(uid)
          if (!adminProfile) {
            adminProfile = await createUserProfile(firebaseUser, { name: "Administrator" })
          }
        } catch (adminErr) {
          console.warn("[AuthContext] Admin profile sync warning:", adminErr)
        }
        if (!adminProfile) {
          adminProfile = {
            uid,
            id: uid,
            name: firebaseUser.displayName || "Administrator",
            email,
            role: ROLES.ADMIN,
            status: "active",
            busId: null,
            routeId: null,
          }
        }
        persistAdminLocally(uid, adminProfile)
        setProfile(adminProfile)
        setRole(ROLES.ADMIN)
        setError(null)
        return
      }

      // ── 2. Check localStorage for a previously-persisted role ────────
      const localRole = getLocalRole(uid)
      if (localRole === ROLES.ADMIN) {
        let adminProfile = await getCurrentUserProfile(uid)
        if (!adminProfile) {
          adminProfile = { name: email, email, role: ROLES.ADMIN, status: "active", busId: null, routeId: null }
        }
        setProfile(adminProfile)
        setRole(ROLES.ADMIN)
        setError(null)
        return
      }

      // ── 3. NON-ADMIN: read role from Firestore / RTDB ────────────────
      let userProfile = await getCurrentUserProfile(uid)
      if (!userProfile) {
        // First time login — create profile with default user role
        userProfile = await createUserProfile(firebaseUser)
      }

      setProfile(userProfile)
      setRole(normalizeRole(userProfile?.role))
      setError(null)
    } catch (err) {
      console.error("[AuthContext] Error loading user profile:", err)
      setError(err.message)
      setRole(isAdminEmail(email) ? ROLES.ADMIN : ROLES.USER)
    } finally {
      setLoading(false)
    }
  }, [])

  // ── Listen for Firebase Auth session changes ─────────────────────────────
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (signupInProgressRef.current) {
        return
      }
      if (firebaseUser) {
        setLoading(true)
      }
      await loadUserProfile(firebaseUser)
    })
    return () => unsubscribe()
  }, [loadUserProfile])

  // ── login: Firebase Auth verifies credentials, then load profile ─────────
  // Note: Do NOT toggle global `loading` before signInWithEmailAndPassword resolves,
  // otherwise ProtectedRoute unmounts <Login /> and discards any auth error message.
  const login = async (email, password) => {
    setError(null)
    const cred = await loginUser(email, password)
    if (isAdminEmail(email)) {
      const uid = cred.user.uid
      const adminProfile = {
        uid,
        id: uid,
        name: cred.user.displayName || "Administrator",
        email: email.toLowerCase().trim(),
        role: ROLES.ADMIN,
        status: "active",
        busId: null,
        routeId: null,
      }
      persistAdminLocally(uid, adminProfile)
      setUser(cred.user)
      setProfile(adminProfile)
      setRole(ROLES.ADMIN)
    }
    return cred.user
  }

  // ── signup: creates account + user profile without racing onAuthStateChanged
  const signup = async (name, email, password, phone = "") => {
    setError(null)
    signupInProgressRef.current = true
    try {
      const { user: newUser, profile: newProfile } = await signupUser(name, email, password, phone)
      setUser(newUser)
      setProfile(newProfile)
      setRole(normalizeRole(newProfile?.role))
      setLoading(false)
      return newUser
    } finally {
      signupInProgressRef.current = false
    }
  }

  // ── logout: clear Firebase session + local admin data ───────────────────
  const logout = async () => {
    setError(null)
    const currentUid = user?.uid
    await logoutUser()
    clearLocalAuth(currentUid)
    setUser(null)
    setProfile(null)
    setRole(null)
  }

  const refreshProfile = async () => {
    if (user) await loadUserProfile(user)
  }

  const value = {
    user,
    profile,
    role,
    loading,
    error,
    isDriver:  normalizeRole(role) === ROLES.DRIVER,
    isAdmin:   normalizeRole(role) === ROLES.ADMIN,
    isStaff:   normalizeRole(role) === ROLES.STAFF,
    isStudent: normalizeRole(role) === ROLES.USER || normalizeRole(role) === "student",
    isUser:    normalizeRole(role) === ROLES.USER || normalizeRole(role) === "student",
    login,
    signup,
    logout,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default AuthContext
