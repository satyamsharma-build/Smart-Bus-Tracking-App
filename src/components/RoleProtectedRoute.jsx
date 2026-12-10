// =============================================
// ROLE-PROTECTED ROUTE COMPONENT
// =============================================
// Restricts access to users with authorized roles.
// Authorization is determined SOLELY by the authoritative
// role fetched from Firebase Realtime Database.
// localStorage manipulation has ZERO effect here.
// =============================================

import { useAuth } from "../hooks/useAuth"

export default function RoleProtectedRoute({
  allowedRoles = ["driver", "admin"],
  children,
  onRedirect,
}) {
  const { role, loading } = useAuth()

  if (loading) {
    return null
  }

  const isAuthorized = allowedRoles.includes(role)

  if (!isAuthorized) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "60px 20px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            maxWidth: "480px",
            background: "#ffffff",
            padding: "32px",
            borderRadius: "12px",
            boxShadow: "0 4px 20px rgba(0, 0, 0, 0.08)",
            border: "1px solid #fee2e2",
          }}
        >
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              backgroundColor: "#fee2e2",
              color: "#dc2626",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
            }}
          >
            <svg viewBox="0 0 24 24" width="32" height="32" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
            </svg>
          </div>
          <h3 style={{ color: "#991b1b", margin: "0 0 8px 0", fontSize: "20px" }}>
            Access Denied
          </h3>
          <p style={{ color: "#6b7280", margin: "0 0 20px 0", fontSize: "14px", lineHeight: "1.5" }}>
            Driver authorization is required to access this dashboard. Your account is
            registered as <strong>{role || "student"}</strong>.
          </p>
          <button
            type="button"
            className="login-btn"
            onClick={onRedirect || (() => { window.location.hash = "#/home" })}
            style={{ margin: "0 auto", padding: "10px 24px", width: "auto" }}
          >
            Back to Safe Dashboard
          </button>
        </div>
      </div>
    )
  }

  return children
}
