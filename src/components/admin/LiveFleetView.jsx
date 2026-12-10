// =============================================
// ADMIN: LIVE FLEET VIEW
// =============================================
// Real-time overview of fleet metrics and active live bus locations.
// Listens to Firebase Realtime Database live locations.
// =============================================

import { useState, useEffect } from "react"
import { subscribeToAllLiveLocations } from "../../services/dataService"
import { useAllBusOccupancies, sanitizeOccupancy } from "../../services/occupancyService"

function LiveFleetView({ buses = [], drivers = [], routes = [], assignments = [], onViewRoute }) {
  const [liveLocations, setLiveLocations] = useState({})
  const [now, setNow] = useState(() => Date.now())
  const { occupancyMap } = useAllBusOccupancies()

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const unsubscribe = subscribeToAllLiveLocations((locations) => {
      setLiveLocations(locations || {})
    })
    return () => {
      if (typeof unsubscribe === "function") unsubscribe()
    }
  }, [])

  // Fleet Statistics
  const totalBuses = buses.length
  const activeBuses = buses.filter((b) => b.status === "active").length
  const maintenanceBuses = buses.filter((b) => b.status === "maintenance").length
  const totalDrivers = drivers.length
  const activeDrivers = drivers.filter((d) => d.status === "active").length
  const activeAssignments = assignments.filter((a) => a.status === "active").length
  const activeRoutes = routes.filter((r) => r.status === "active").length

  return (
    <div className="admin-fleet-view">
      {/* Fleet Metric KPI Cards */}
      <div className="admin-kpi-grid">
        <div className="admin-kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Buses in Fleet</span>
            <span className="kpi-icon">🚌</span>
          </div>
          <div className="kpi-value">{totalBuses}</div>
          <div className="kpi-subtext">
            <span className="kpi-highlight-green">{activeBuses} Active</span>
            {maintenanceBuses > 0 && <span> · {maintenanceBuses} In Maint.</span>}
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Active Drivers</span>
            <span className="kpi-icon">👨‍✈️</span>
          </div>
          <div className="kpi-value">{activeDrivers}</div>
          <div className="kpi-subtext">
            <span>{totalDrivers} Total registered</span>
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Active Routes</span>
            <span className="kpi-icon">🗺️</span>
          </div>
          <div className="kpi-value">{activeRoutes}</div>
          <div className="kpi-subtext">
            <span>Destination: KPGU Campus</span>
          </div>
        </div>

        <div className="admin-kpi-card">
          <div className="kpi-header">
            <span className="kpi-title">Live Assignments</span>
            <span className="kpi-icon">🔗</span>
          </div>
          <div className="kpi-value">{activeAssignments}</div>
          <div className="kpi-subtext">
            <span className="kpi-highlight-green">Bus + Driver + Route</span>
          </div>
        </div>
      </div>

      {/* Active Fleet Live Status Section */}
      <div className="admin-section-card">
        <div className="admin-section-header">
          <div>
            <h3 className="admin-section-title">Real-Time Fleet Operations</h3>
            <p className="admin-section-desc">
              Live location reports received from driver dashboards and GPS trackers.
            </p>
          </div>
          <span className="live-ping-badge">
            <span className="live-ping-dot"></span> Live Sync Active
          </span>
        </div>

        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Bus</th>
                <th>Assigned Route</th>
                <th>Assigned Driver</th>
                <th>Occupancy</th>
                <th>GPS Status</th>
                <th>Coordinates</th>
                <th>Last Ping</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {buses.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: "24px", color: "var(--text-muted)" }}>
                    No buses loaded.
                  </td>
                </tr>
              ) : (
                buses.slice(0, 15).map((bus) => {
                  const assignedRoute = routes.find((r) => r.id === bus.routeId)
                  const assignedDriver = drivers.find((d) => d.id === bus.driverId)
                  const location = liveLocations[bus.id] || liveLocations[bus.busNumber]
                  const hasLiveSignal = !!location && now - (location.timestamp || 0) < 60000
                  const occ = occupancyMap[bus.id] || occupancyMap[bus.busNumber] || sanitizeOccupancy(bus, bus.capacity)

                  return (
                    <tr key={bus.id}>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)" }}>
                          {bus.busNumber || bus.id}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                          Cap: {bus.capacity} seats · {bus.id}
                        </div>
                      </td>
                      <td>
                        {assignedRoute ? (
                          <div>
                            <span className="admin-code-tag">{assignedRoute.routeNumber || assignedRoute.id}</span>
                            <div style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
                              {assignedRoute.origin} → {assignedRoute.destination}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Unassigned</span>
                        )}
                      </td>
                      <td>
                        {assignedDriver ? (
                          <div>
                            <div style={{ fontWeight: "500" }}>{assignedDriver.name}</div>
                            <div style={{ fontSize: "11px", color: "var(--text-light)" }}>{assignedDriver.phone}</div>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Unassigned</span>
                        )}
                      </td>
                      {/* Occupancy column (Section 6 - Admin) */}
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)", fontSize: "13px", display: "flex", alignItems: "center", gap: "5px" }}>
                          {occ.currentOccupancy} / {occ.capacity}
                          <span className={`occupancy-status-dot-sm ${occ.statusVariant}`} title={occ.statusText}></span>
                        </div>
                        <div style={{ fontSize: "11px", color: occ.availableSeats > 0 ? "var(--success)" : "var(--danger)", fontWeight: "500" }}>
                          {occ.availableSeats} available
                        </div>
                      </td>
                      <td>
                        {hasLiveSignal ? (
                          <span className="badge-status badge-success">
                            <span className="status-dot green"></span> Transmitting
                          </span>
                        ) : location ? (
                          <span className="badge-status badge-warning">
                            <span className="status-dot amber"></span> Idle
                          </span>
                        ) : (
                          <span className="badge-status badge-neutral">Offline</span>
                        )}
                      </td>
                      <td>
                        {location ? (
                          <span style={{ fontFamily: "monospace", fontSize: "11px" }}>
                            {(location.latitude || location.lat)?.toFixed(4)}, {(location.longitude || location.lng)?.toFixed(4)}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>—</span>
                        )}
                      </td>
                      <td>
                        {location?.timestamp ? (
                          <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                            {new Date(location.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                          </span>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Never</span>
                        )}
                      </td>
                      <td>
                        {assignedRoute && onViewRoute ? (
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => onViewRoute(assignedRoute)}
                          >
                            Track Map
                          </button>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>—</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export default LiveFleetView
