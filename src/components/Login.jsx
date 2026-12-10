// =============================================
// LOGIN & REGISTRATION PAGE
// =============================================
// Authoritative authentication via Firebase Auth and Realtime Database.
// Role is determined SOLELY by the database (users/{uid}/role).
// During account creation, default role is strictly enforced as "user".
// =============================================

import { useState } from "react"
import { useAuth } from "../hooks/useAuth"

export default function Login({ onLogin }) {
  const { login, signup } = useAuth()

  const [mode, setMode] = useState("signin") // "signin" or "signup"
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      if (mode === "signin") {
        const user = await login(email, password)
        if (onLogin) onLogin(user)
      } else {
        if (!name.trim()) {
          throw new Error("Please enter your name.")
        }
        if (password.length < 6) {
          throw new Error("Password should be at least 6 characters.")
        }
        const user = await signup(name, email, password, phone)
        if (onLogin) onLogin(user)
      }
    } catch (err) {
      // Format friendly Firebase error messages
      const code = err?.code || ""
      let msg = err?.message || "Authentication failed."
      if (
        code === "auth/invalid-credential" ||
        code === "auth/wrong-password" ||
        code === "auth/user-not-found" ||
        msg.includes("auth/invalid-credential") ||
        msg.includes("auth/wrong-password") ||
        msg.includes("auth/user-not-found")
      ) {
        msg = "Invalid email or password. Please check your credentials."
      } else if (code === "auth/email-already-in-use" || msg.includes("auth/email-already-in-use")) {
        msg = "This email is already registered. Please sign in instead."
      } else if (code === "auth/weak-password" || msg.includes("auth/weak-password")) {
        msg = "Password is too weak. Please use at least 6 characters."
      } else if (code === "auth/invalid-email" || msg.includes("auth/invalid-email")) {
        msg = "Please provide a valid email address."
      } else if (code === "auth/too-many-requests" || msg.includes("auth/too-many-requests")) {
        msg = "Too many failed attempts. Please wait a moment and try again."
      } else if (code === "auth/network-request-failed" || msg.includes("auth/network-request-failed")) {
        msg = "Network error while contacting authentication service. Please check your internet connection."
      }
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        {/* App title */}
        <div className="login-header">
          <span
            className="login-icon"
            style={{ display: "inline-flex", justifyContent: "center", marginBottom: "8px" }}
          >
            <svg
              viewBox="0 0 24 24"
              width="48"
              height="48"
              fill="currentColor"
              style={{ color: "var(--primary)" }}
            >
              <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z" />
            </svg>
          </span>
          <h2>Bus Tracker</h2>
          <p>Real-Time Bus Tracking System</p>
        </div>

        {/* Mode Selector (Sign In vs Create Account) */}
        <div className="role-selector">
          <div className="role-buttons">
            <button
              type="button"
              className={`role-btn ${mode === "signin" ? "active" : ""}`}
              onClick={() => {
                setMode("signin")
                setError("")
              }}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M10 17l5-5-5-5v10z" />
              </svg>
              Sign In
            </button>
            <button
              type="button"
              className={`role-btn ${mode === "signup" ? "active" : ""}`}
              onClick={() => {
                setMode("signup")
                setError("")
              }}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
              Create Account
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Name input (only for sign up) */}
          {mode === "signup" && (
            <input
              type="text"
              placeholder="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="login-input"
              required
            />
          )}

          {/* Phone Number input (only for sign up) */}
          {mode === "signup" && (
            <input
              type="tel"
              placeholder="Phone Number (e.g. 9876543210)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="login-input"
            />
          )}

          {/* Email input */}
          <input
            type="email"
            placeholder="Email Address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="login-input"
            required
          />

          {/* Password input with show/hide toggle */}
          <div className="password-wrapper">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="login-input"
              required
            />
            <span
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Hide" : "Show"}
            </span>
          </div>

          {/* Security notice for registration */}
          {mode === "signup" && (
            <p style={{ fontSize: "12px", color: "var(--text-light)", marginBottom: "16px", lineHeight: "1.4" }}>
              Note: New accounts are registered with user privileges. Driver and Administrator roles are assigned in Firebase by an administrator.
            </p>
          )}

          {/* Error message */}
          {error && <p className="login-error">{error}</p>}

          {/* Submit button */}
          <button type="submit" className="login-btn" disabled={loading}>
            {loading
              ? mode === "signin"
                ? "Signing in..."
                : "Creating account..."
              : mode === "signin"
              ? "Sign In"
              : "Register Account"}
          </button>
        </form>
      </div>
    </div>
  )
}
