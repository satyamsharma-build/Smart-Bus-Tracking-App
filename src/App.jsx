// =============================================
// MAIN APP COMPONENT
// =============================================
// Authoritative role verification via Firebase Realtime Database.
// Flow:
//   Loading auth / role → Loading screen
//   Not logged in → Login / Signup page
//   Logged in as driver → Driver Dashboard
//   Logged in as student/staff → Home (route cards)
//   Manual navigation to driver route → Protected by RoleProtectedRoute
// =============================================

import { useState, useEffect } from "react"
import { AuthProvider, useAuth } from "./hooks/useAuth"
import Login from "./components/Login"
import NavBar from "./components/NavBar"
import Home from "./components/Home"
import DriverDashboard from "./components/DriverDashboard"
import AdminDashboard from "./components/AdminDashboard"
import ProtectedRoute from "./components/ProtectedRoute"
import RoleProtectedRoute from "./components/RoleProtectedRoute"

function AppContent() {
  const { user, loading, isDriver, isAdmin } = useAuth()
  const [explicitView, setExplicitView] = useState(() => {
    if (typeof window !== "undefined") {
      const hash = window.location.hash
      const path = window.location.pathname
      if (hash.includes("admin") || path.includes("admin")) return "admin"
      if (hash.includes("driver") || path.includes("driver")) return "driver"
      if (hash.includes("home") || hash.includes("routes")) return "home"
    }
    return null
  })

  // Synchronize hash / URL changes (e.g. #/admin, #/driver, #/home)
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash
      if (hash.includes("admin")) {
        setExplicitView("admin")
      } else if (hash.includes("driver")) {
        setExplicitView("driver")
      } else if (hash.includes("home") || hash.includes("routes")) {
        setExplicitView("home")
      }
    }

    window.addEventListener("hashchange", handleHashChange)
    return () => window.removeEventListener("hashchange", handleHashChange)
  }, [])

  // Prevent flash while verifying Firebase session & database profile
  if (loading) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          gap: "14px",
          color: "var(--primary, #1e3a8a)",
          background: "var(--bg-main, #f8fafc)",
        }}
      >
        <div
          style={{
            width: "40px",
            height: "40px",
            border: "4px solid rgba(30, 58, 138, 0.15)",
            borderTop: "4px solid #1e3a8a",
            borderRadius: "50%",
            animation: "app-spin 0.8s linear infinite",
          }}
        />
        <div style={{ fontSize: "16px", fontWeight: "600", color: "#1e3a8a" }}>
          Authenticating Bus Tracker...
        </div>
        <style>{`
          @keyframes app-spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    )
  }

  // Not logged in → Show Login / Signup view
  if (!user) {
    return <Login />
  }

  // Determine active view:
  // If user is Admin, default to "admin" unless they explicitly chose "home" or "driver"
  const defaultView = isAdmin ? "admin" : isDriver ? "driver" : "home"
  const activeView =
    isAdmin && explicitView !== "home" && explicitView !== "driver"
      ? "admin"
      : explicitView || defaultView

  return (
    <div className="app-container">
      <NavBar
        currentView={activeView}
        onViewChange={(view) => {
          setExplicitView(view)
          window.location.hash = `#/${view}`
        }}
      />

      <div className="page-content">
        {activeView === "admin" ? (
          // Admin Dashboard strictly protected by RoleProtectedRoute
          <RoleProtectedRoute
            allowedRoles={["admin"]}
            onRedirect={() => {
              setExplicitView("home")
              window.location.hash = "#/home"
            }}
          >
            <AdminDashboard
              onViewRoute={() => {
                setExplicitView("home")
                window.location.hash = "#/home"
              }}
            />
          </RoleProtectedRoute>
        ) : activeView === "driver" ? (
          // Driver Dashboard strictly protected by RoleProtectedRoute
          <RoleProtectedRoute
            allowedRoles={["driver", "admin"]}
            onRedirect={() => {
              setExplicitView("home")
              window.location.hash = "#/home"
            }}
          >
            <DriverDashboard />
          </RoleProtectedRoute>
        ) : (
          // Student / Staff / Parent Home view
          <Home />
        )}
      </div>
    </div>
  )
}

function App() {
  return (
    <AuthProvider>
      <ProtectedRoute fallback={<Login />}>
        <AppContent />
      </ProtectedRoute>
    </AuthProvider>
  )
}

export default App
