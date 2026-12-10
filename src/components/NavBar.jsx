// =============================================
// NAVBAR COMPONENT
// =============================================
// Displays application brand, current authenticated user profile,
// verified role badge, and secure logout button.
// =============================================

import { useAuth } from "../hooks/useAuth"
import { roleLabel } from "../data/roles"

function NavBar({ onLogout, currentView, onViewChange }) {
  const { user, profile, role, logout } = useAuth()

  const handleLogout = async () => {
    await logout()
    if (onLogout) onLogout()
  }

  const displayRole = roleLabel(role)
  const badgeColor =
    role === "driver"
      ? { bg: "#dbeafe", text: "#1d4ed8", border: "#93c5fd" }
      : role === "admin"
      ? { bg: "#fef3c7", text: "#b45309", border: "#fde68a" }
      : role === "staff"
      ? { bg: "#ecfdf5", text: "#047857", border: "#a7f3d0" }
      : { bg: "#f1f5f9", text: "#475569", border: "#cbd5e1" }

  return (
    <nav className="navbar">
      <div className="navbar-left">
        <span className="navbar-icon" style={{ display: "inline-flex", alignItems: "center" }}>
          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor">
            <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z" />
          </svg>
        </span>
        <span className="navbar-title">Bus Tracker</span>

        {/* View Switcher for Drivers/Admins */}
        {onViewChange && (role === "admin" || role === "driver") && (
          <div style={{ marginLeft: "16px", display: "flex", gap: "6px" }}>
            {role === "admin" && (
              <button
                type="button"
                onClick={() => onViewChange("admin")}
                style={{
                  background: currentView === "admin" ? "rgba(245, 158, 11, 0.3)" : "transparent",
                  color: currentView === "admin" ? "#fef3c7" : "#ffffff",
                  border: currentView === "admin" ? "1px solid #fde68a" : "1px solid rgba(255, 255, 255, 0.4)",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  fontSize: "12px",
                  cursor: "pointer",
                  fontWeight: currentView === "admin" ? "700" : "normal",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>⚙️</span> Admin Panel
              </button>
            )}
            <button
              type="button"
              onClick={() => onViewChange("home")}
              style={{
                background: currentView === "home" ? "rgba(255, 255, 255, 0.2)" : "transparent",
                color: "#ffffff",
                border: "1px solid rgba(255, 255, 255, 0.4)",
                padding: "4px 10px",
                borderRadius: "6px",
                fontSize: "12px",
                cursor: "pointer",
                fontWeight: currentView === "home" ? "600" : "normal",
              }}
            >
              Routes View
            </button>
            <button
              type="button"
              onClick={() => onViewChange("driver")}
              style={{
                background: currentView === "driver" ? "rgba(255, 255, 255, 0.2)" : "transparent",
                color: "#ffffff",
                border: "1px solid rgba(255, 255, 255, 0.4)",
                padding: "4px 10px",
                borderRadius: "6px",
                fontSize: "12px",
                cursor: "pointer",
                fontWeight: currentView === "driver" ? "600" : "normal",
              }}
            >
              Driver Panel
            </button>
          </div>
        )}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
        {user && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                fontSize: "13px",
                color: "rgba(255, 255, 255, 0.9)",
                display: "none",
              }}
              className="navbar-user-name"
            >
              {profile?.name || user.email}
            </span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                backgroundColor: badgeColor.bg,
                color: badgeColor.text,
                border: `1px solid ${badgeColor.border}`,
                padding: "2px 8px",
                borderRadius: "12px",
              }}
            >
              {displayRole}
            </span>
          </div>
        )}
        <button className="logout-btn" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </nav>
  )
}

export default NavBar
