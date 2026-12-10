// =============================================
// ADMIN: ASSIGNMENT SYSTEM
// =============================================
// Robust assignment of Bus + Driver + Route.
// Pre-validates active status, detects conflicts, prevents multiple active
// assignments for the same driver or bus, and synchronizes linked entities.
// =============================================

import { useState, useMemo } from "react"
import {
  createAssignment,
  deactivateAssignment,
  deleteAssignment,
  validateAssignment,
} from "../../services/adminService"

function AssignmentManagement({ assignments = [], buses = [], drivers = [], routes = [] }) {
  const [statusFilter, setStatusFilter] = useState("active") // "active", "inactive", "all"
  const [search, setSearch] = useState("")
  const [showCreateModal, setShowCreateModal] = useState(false)

  const [newAssignment, setNewAssignment] = useState({
    busId: "",
    driverId: "",
    routeId: "",
  })

  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const showNotification = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 6000)
  }

  // Active entities only for new assignments
  const activeBuses = useMemo(() => buses.filter((b) => b.status === "active"), [buses])
  const activeDrivers = useMemo(() => drivers.filter((d) => d.status === "active"), [drivers])
  const activeRoutes = useMemo(() => routes.filter((r) => r.status === "active"), [routes])

  // Conflict Pre-Check in UI
  const conflictWarning = useMemo(() => {
    if (!newAssignment.busId || !newAssignment.driverId || !newAssignment.routeId) return null

    const check = validateAssignment({
      busId: newAssignment.busId,
      driverId: newAssignment.driverId,
      routeId: newAssignment.routeId,
      buses,
      drivers,
      routes,
      assignments,
    })

    if (!check.valid) {
      return check.error
    }
    return null
  }, [newAssignment, buses, drivers, routes, assignments])

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter((a) => {
      const matchStatus = statusFilter === "all" || a.status === statusFilter
      const query = search.toLowerCase().trim()
      const bus = buses.find((b) => b.id === a.busId)
      const driver = drivers.find((d) => d.id === a.driverId)
      const route = routes.find((r) => r.id === a.routeId)

      const matchSearch =
        !query ||
        a.id?.toLowerCase().includes(query) ||
        a.busId?.toLowerCase().includes(query) ||
        bus?.busNumber?.toLowerCase().includes(query) ||
        driver?.name?.toLowerCase().includes(query) ||
        route?.routeNumber?.toLowerCase().includes(query) ||
        route?.origin?.toLowerCase().includes(query)

      return matchStatus && matchSearch
    })
  }, [assignments, buses, drivers, routes, statusFilter, search])

  // Create Assignment
  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newAssignment.busId || !newAssignment.driverId || !newAssignment.routeId) {
      showNotification("error", "Please select a Bus, Driver, and Route.")
      return
    }

    setSubmitting(true)
    try {
      await createAssignment({
        busId: newAssignment.busId,
        driverId: newAssignment.driverId,
        routeId: newAssignment.routeId,
        buses,
        drivers,
        routes,
        assignments,
      })

      showNotification("success", "Assignment created and synchronized with Bus, Driver, and Route records.")
      setShowCreateModal(false)
      setNewAssignment({ busId: "", driverId: "", routeId: "" })
    } catch (err) {
      showNotification("error", err.message || "Failed to create assignment.")
    } finally {
      setSubmitting(false)
    }
  }

  // Deactivate Assignment
  const handleDeactivate = async (assignment) => {
    if (!window.confirm(`Deactivate assignment ${assignment.id}? This will unlink the bus, driver, and route.`)) {
      return
    }
    setSubmitting(true)
    try {
      await deactivateAssignment(assignment.id, {
        busId: assignment.busId,
        driverId: assignment.driverId,
        routeId: assignment.routeId,
        drivers,
      })
      showNotification("success", `Assignment '${assignment.id}' deactivated and linkages unassigned.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to deactivate assignment.")
    } finally {
      setSubmitting(false)
    }
  }

  // Delete Assignment
  const handleDelete = async (assignment) => {
    if (!window.confirm(`Permanently delete assignment ${assignment.id}?`)) return
    setSubmitting(true)
    try {
      await deleteAssignment(assignment.id, {
        busId: assignment.busId,
        driverId: assignment.driverId,
        routeId: assignment.routeId,
        drivers,
      })
      showNotification("success", `Assignment '${assignment.id}' deleted.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to delete assignment.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-assignments-view">
      {/* Feedback Banner */}
      {feedback && (
        <div className={`admin-alert ${feedback.type === "success" ? "admin-alert-success" : "admin-alert-danger"}`}>
          <span>{feedback.message}</span>
          <button type="button" className="alert-close-btn" onClick={() => setFeedback(null)}>
            ×
          </button>
        </div>
      )}

      {/* Toolbar */}
      <div className="admin-toolbar">
        <div className="admin-toolbar-left">
          <div className="admin-search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search assignments by bus, driver, route..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-input"
            />
          </div>

          <div className="admin-filter-pills">
            {["active", "inactive", "all"].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "All Assignments" : st.charAt(0).toUpperCase() + st.slice(1)}
                <span className="pill-count">
                  {st === "all" ? assignments.length : assignments.filter((a) => a.status === st).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="admin-btn-primary"
          onClick={() => setShowCreateModal(true)}
        >
          + Create Assignment
        </button>
      </div>

      {/* Assignments Table */}
      <div className="admin-section-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Assignment ID</th>
                <th>Bus Details</th>
                <th>Assigned Driver</th>
                <th>Assigned Route</th>
                <th>Status</th>
                <th>Last Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAssignments.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    No assignments found for this filter.
                  </td>
                </tr>
              ) : (
                filteredAssignments.map((a) => {
                  const bus = buses.find((b) => b.id === a.busId)
                  const driver = drivers.find((d) => d.id === a.driverId)
                  const route = routes.find((r) => r.id === a.routeId)

                  return (
                    <tr key={a.id}>
                      <td>
                        <span className="admin-code-tag" style={{ fontWeight: "700" }}>{a.id}</span>
                      </td>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--primary)" }}>
                          {bus?.busNumber || a.busNumber || a.busId}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                          ID: {a.busId} · Cap: {bus?.capacity || "—"}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: "500" }}>
                          {driver?.name || a.driverName || a.driverId}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                          {driver?.phone || "ID: " + a.driverId}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: "600" }}>
                          {route?.routeNumber || a.routeId}
                        </div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {route?.origin || a.routeName} → {route?.destination || "KPGU"}
                        </div>
                      </td>
                      <td>
                        <span className={`badge-status ${a.status === "active" ? "badge-success" : "badge-neutral"}`}>
                          <span className={`status-dot ${a.status === "active" ? "green" : "gray"}`}></span>
                          {a.status === "active" ? "Active Link" : "Inactive / Closed"}
                        </span>
                      </td>
                      <td>
                        <span style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                          {a.updatedAt || a.createdAt ? new Date(a.updatedAt || a.createdAt).toLocaleDateString() : "—"}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px" }}>
                          {a.status === "active" && (
                            <button
                              type="button"
                              className="admin-btn-secondary"
                              style={{ padding: "4px 8px", fontSize: "12px" }}
                              onClick={() => handleDeactivate(a)}
                              disabled={submitting}
                            >
                              Deactivate
                            </button>
                          )}
                          <button
                            type="button"
                            className="admin-btn-danger"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleDelete(a)}
                            disabled={submitting}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Assignment Modal */}
      {showCreateModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Create Fleet Assignment</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreate} className="admin-form">
              <div className="assignment-formula-banner">
                <span>🚌 Bus</span>
                <span>+</span>
                <span>👨‍✈️ Driver</span>
                <span>+</span>
                <span>🗺️ Route</span>
                <span>=</span>
                <strong>Active Fleet Assignment</strong>
              </div>

              {/* Conflict Warning Indicator */}
              {conflictWarning && (
                <div className="admin-alert admin-alert-danger" style={{ margin: "12px 0", fontSize: "13px" }}>
                  ⚠️ {conflictWarning}
                </div>
              )}

              {/* Bus Selection */}
              <div className="admin-form-group">
                <label>1. Select Bus (In-Service / Active Only) *</label>
                <select
                  required
                  value={newAssignment.busId}
                  onChange={(e) => setNewAssignment({ ...newAssignment, busId: e.target.value })}
                  className="admin-input"
                >
                  <option value="">-- Choose Active Bus --</option>
                  {activeBuses.map((b) => {
                    const isAlreadyAssigned = assignments.some((a) => a.busId === b.id && a.status === "active")
                    return (
                      <option key={b.id} value={b.id}>
                        {b.busNumber} ({b.id}) – Capacity: {b.capacity} {isAlreadyAssigned ? "⚠️ [Currently Assigned]" : "✓ [Available]"}
                      </option>
                    )
                  })}
                </select>
              </div>

              {/* Driver Selection */}
              <div className="admin-form-group">
                <label>2. Select Driver (Active Only) *</label>
                <select
                  required
                  value={newAssignment.driverId}
                  onChange={(e) => setNewAssignment({ ...newAssignment, driverId: e.target.value })}
                  className="admin-input"
                >
                  <option value="">-- Choose Active Driver --</option>
                  {activeDrivers.map((d) => {
                    const isAlreadyAssigned = assignments.some((a) => a.driverId === d.id && a.status === "active")
                    return (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.phone || d.id}) {isAlreadyAssigned ? "⚠️ [Currently Assigned]" : "✓ [Available]"}
                      </option>
                    )
                  })}
                </select>
              </div>

              {/* Route Selection */}
              <div className="admin-form-group">
                <label>3. Select Corridor Route (Active Only) *</label>
                <select
                  required
                  value={newAssignment.routeId}
                  onChange={(e) => setNewAssignment({ ...newAssignment, routeId: e.target.value })}
                  className="admin-input"
                >
                  <option value="">-- Choose Active Route Corridor --</option>
                  {activeRoutes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.routeNumber} – {r.origin} → {r.destination}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary"
                  disabled={submitting || Boolean(conflictWarning)}
                >
                  {submitting ? "Assigning..." : "Confirm & Link Assignment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default AssignmentManagement
