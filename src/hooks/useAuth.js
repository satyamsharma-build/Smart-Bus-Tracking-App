// =============================================
// REUSABLE USEAUTH HOOK
// =============================================

import { useContext } from "react"
import { AuthContext } from "../context/AuthContext"

export { AuthProvider, AuthContext } from "../context/AuthContext"

/**
 * Reusable hook to access authoritative authentication state, role, and actions.
 */
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

export default useAuth
