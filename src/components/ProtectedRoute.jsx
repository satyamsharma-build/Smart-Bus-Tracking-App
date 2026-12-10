// =============================================
// PROTECTED ROUTE COMPONENT
// =============================================
// Ensures only authenticated users can access the route.
// Renders an authoritative loading screen while checking auth state.
// =============================================

import { useAuth } from "../hooks/useAuth"

export default function ProtectedRoute({ children, fallback = null }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          gap: "12px",
          color: "var(--primary, #1e3a8a)",
          fontFamily: "inherit",
        }}
      >
        <div
          style={{
            width: "36px",
            height: "36px",
            border: "4px solid rgba(30, 58, 138, 0.2)",
            borderTop: "4px solid #1e3a8a",
            borderRadius: "50%",
            animation: "spin 0.8s linear infinite",
          }}
        />
        <p style={{ fontSize: "16px", fontWeight: "500" }}>Verifying session...</p>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  if (!user) {
    return fallback
  }

  return children
}
