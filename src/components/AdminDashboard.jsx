// =============================================
// ADMIN DASHBOARD
// =============================================
// Comprehensive administration portal for the Smart Bus Tracking App.
// Subscribes to real-time Firebase data across all operational entities.
// Reuses the existing design system, card styles, buttons, and tokens.
// =============================================

import { useState } from "react"
import { useAuth } from "../hooks/useAuth"
import {
  useUsers,
  useBuses,
  useRoutes,
  useDrivers,
  useAssignments,
} from "../hooks/useAppData"

import LiveFleetView from "./admin/LiveFleetView"
import UserManagement from "./admin/UserManagement"
import BusManagement from "./admin/BusManagement"
import DriverManagement from "./admin/DriverManagement"
import RouteManagement from "./admin/RouteManagement"
import AssignmentManagement from "./admin/AssignmentManagement"

function AdminDashboard({ onViewRoute }) {
  const { user, profile } = useAuth()
  const [activeTab, setActiveTab] = useState("overview")

  // Real-time hooks connected to Firebase
  const { users, loading: usersLoading, error: usersError } = useUsers()
  const { buses, loading: busesLoading } = useBuses()
  const { routes, loading: routesLoading } = useRoutes()
  const { drivers, loading: driversLoading } = useDrivers()
  const { assignments, loading: assignmentsLoading } = useAssignments()

  const isInitialLoading =
    usersLoading && busesLoading && routesLoading && driversLoading && assignmentsLoading

  return (
    <div className="admin-container">
      {/* Header Banner */}
      <div className="admin-header">
        <div className="admin-header-content">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <h1 className="admin-title">Admin Management Portal</h1>
              <span className="admin-verified-badge">
                <span className="live-ping-dot" style={{ background: "#f59e0b" }}></span> Verified Admin
              </span>
            </div>
            <p className="admin-subtitle">
              Manage users, transit corridors, buses, driver assignments, and live fleet operations.
            </p>
          </div>

          <div className="admin-user-card">
            <div className="admin-user-avatar">
              {(profile?.name || user?.email || "A").charAt(0).toUpperCase()}
            </div>
            <div>
              <div style={{ fontWeight: "600", fontSize: "14px", color: "var(--text-main)" }}>
                {profile?.name || "Administrator"}
              </div>
              <div style={{ fontSize: "12px", color: "var(--text-light)" }}>
                {user?.email}
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation Navigation */}
        <div className="admin-tabs">
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            📊 Live Fleet Tracking
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            👥 Users ({users.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "routes" ? "active" : ""}`}
            onClick={() => setActiveTab("routes")}
          >
            🗺️ Routes & Stops ({routes.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "buses" ? "active" : ""}`}
            onClick={() => setActiveTab("buses")}
          >
            🚌 Buses ({buses.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "drivers" ? "active" : ""}`}
            onClick={() => setActiveTab("drivers")}
          >
            👨‍✈️ Drivers ({drivers.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "assignments" ? "active" : ""}`}
            onClick={() => setActiveTab("assignments")}
          >
            🔗 Assignments ({assignments.length})
          </button>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="admin-content-area">
        {isInitialLoading ? (
          <div className="admin-loading-card">
            <div className="spinner"></div>
            <p>Loading database records...</p>
          </div>
        ) : (
          <>
            {activeTab === "overview" && (
              <LiveFleetView
                buses={buses}
                drivers={drivers}
                routes={routes}
                assignments={assignments}
                onViewRoute={onViewRoute}
              />
            )}

            {activeTab === "users" && (
              <UserManagement
                users={users}
                routes={routes}
                buses={buses}
                loading={usersLoading}
                error={usersError}
              />
            )}

            {activeTab === "routes" && (
              <RouteManagement
                routes={routes}
              />
            )}

            {activeTab === "buses" && (
              <BusManagement
                buses={buses}
                routes={routes}
                drivers={drivers}
              />
            )}

            {activeTab === "drivers" && (
              <DriverManagement
                drivers={drivers}
                buses={buses}
                routes={routes}
                users={users}
              />
            )}

            {activeTab === "assignments" && (
              <AssignmentManagement
                assignments={assignments}
                buses={buses}
                drivers={drivers}
                routes={routes}
              />
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default AdminDashboard
