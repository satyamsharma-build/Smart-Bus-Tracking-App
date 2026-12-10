// =============================================
// ADMIN: ROUTE & STOPS MANAGEMENT
// =============================================
// Full CRUD for routes and nested sequence-preserving stop management.
// Preserves existing route data, landmarks, and destination.
// =============================================

import { useState, useMemo } from "react"
import {
  createRoute,
  updateRoute,
  deleteRoute,
  addRouteStop,
  updateRouteStop,
  deleteRouteStop,
} from "../../services/adminService"

function RouteManagement({ routes = [] }) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [editingRoute, setEditingRoute] = useState(null)
  const [managingStopsRoute, setManagingStopsRoute] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)

  const [newRoute, setNewRoute] = useState({
    id: "",
    routeNumber: "",
    routeName: "",
    origin: "",
    destination: "KPGU University Campus",
    via: "",
    status: "active",
  })

  // Stops editor state
  const [newStop, setNewStop] = useState({ name: "", lat: 22.3, lng: 73.18 })
  const [editingStop, setEditingStop] = useState(null)

  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const showNotification = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 5000)
  }

  const filteredRoutes = useMemo(() => {
    return routes.filter((r) => {
      const matchStatus = statusFilter === "all" || r.status === statusFilter
      const query = search.toLowerCase().trim()
      const matchSearch =
        !query ||
        r.routeNumber?.toLowerCase().includes(query) ||
        r.routeName?.toLowerCase().includes(query) ||
        r.origin?.toLowerCase().includes(query) ||
        r.destination?.toLowerCase().includes(query) ||
        r.id?.toLowerCase().includes(query)
      return matchStatus && matchSearch
    })
  }, [routes, statusFilter, search])

  // Save Route Edit
  const handleSaveRouteEdit = async (e) => {
    e.preventDefault()
    if (!editingRoute) return
    setSubmitting(true)
    try {
      await updateRoute(editingRoute.id, {
        routeNumber: editingRoute.routeNumber,
        routeName: editingRoute.routeName,
        origin: editingRoute.origin,
        destination: editingRoute.destination,
        via: editingRoute.via,
        status: editingRoute.status,
      })
      showNotification("success", `Route '${editingRoute.routeNumber}' updated successfully.`)
      setEditingRoute(null)
    } catch (err) {
      showNotification("error", err.message || "Failed to update route.")
    } finally {
      setSubmitting(false)
    }
  }

  // Toggle Route Status
  const handleToggleRouteStatus = async (route) => {
    const nextStatus = route.status === "active" ? "inactive" : "active"
    setSubmitting(true)
    try {
      await updateRoute(route.id, { status: nextStatus })
      showNotification("success", `Route '${route.routeNumber || route.id}' status set to ${nextStatus}.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to update route status.")
    } finally {
      setSubmitting(false)
    }
  }

  // Delete Route
  const handleDeleteRoute = async (route) => {
    if (!window.confirm(`Are you sure you want to delete Route '${route.name || route.id}'?`)) {
      return
    }
    setSubmitting(true)
    try {
      await deleteRoute(route.id)
      showNotification("success", `Route '${route.routeNumber || route.id}' deleted successfully.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to delete route.")
    } finally {
      setSubmitting(false)
    }
  }

  // Create Route
  const handleCreateRoute = async (e) => {
    e.preventDefault()
    if (!newRoute.routeNumber?.trim() || !newRoute.origin?.trim()) {
      showNotification("error", "Route number and origin are required.")
      return
    }
    setSubmitting(true)
    try {
      await createRoute(newRoute)
      showNotification("success", `Route '${newRoute.routeNumber}' created successfully.`)
      setShowAddModal(false)
      setNewRoute({
        id: "",
        routeNumber: "",
        routeName: "",
        origin: "",
        destination: "KPGU University Campus",
        via: "",
        status: "active",
      })
    } catch (err) {
      showNotification("error", err.message || "Failed to create route.")
    } finally {
      setSubmitting(false)
    }
  }

  // Stops list for the currently managed route
  const currentStopsList = useMemo(() => {
    if (!managingStopsRoute) return []
    // Keep in sync with the route in props
    const liveRoute = routes.find((r) => r.id === managingStopsRoute.id) || managingStopsRoute
    const raw = liveRoute.stops || {}
    const list = Array.isArray(raw) ? [...raw] : Object.values(raw)
    return list.filter(Boolean).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  }, [managingStopsRoute, routes])

  // Add Stop
  const handleAddStop = async (e) => {
    e.preventDefault()
    if (!newStop.name?.trim()) return
    setSubmitting(true)
    try {
      await addRouteStop(managingStopsRoute.id, newStop)
      showNotification("success", `Stop '${newStop.name}' appended to sequence.`)
      setNewStop({ name: "", lat: 22.3, lng: 73.18 })
    } catch (err) {
      showNotification("error", err.message || "Failed to add stop.")
    } finally {
      setSubmitting(false)
    }
  }

  // Save Edit Stop
  const handleSaveStopEdit = async (e) => {
    e.preventDefault()
    if (!editingStop) return
    setSubmitting(true)
    try {
      await updateRouteStop(managingStopsRoute.id, editingStop.id, {
        name: editingStop.name,
        lat: Number(editingStop.lat),
        lng: Number(editingStop.lng),
      })
      showNotification("success", `Stop '${editingStop.name}' updated.`)
      setEditingStop(null)
    } catch (err) {
      showNotification("error", err.message || "Failed to update stop.")
    } finally {
      setSubmitting(false)
    }
  }

  // Delete Stop
  const handleDeleteStop = async (stopId, stopName) => {
    if (!window.confirm(`Are you sure you want to remove stop '${stopName}'?`)) return
    setSubmitting(true)
    try {
      await deleteRouteStop(managingStopsRoute.id, stopId)
      showNotification("success", `Stop '${stopName}' removed. Sequence reordered.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to remove stop.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-routes-view">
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
              placeholder="Search by route code, origin, name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-input"
            />
          </div>

          <div className="admin-filter-pills">
            {["all", "active", "inactive"].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
                <span className="pill-count">
                  {st === "all" ? routes.length : routes.filter((r) => r.status === st).length}
                </span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="admin-btn-primary"
          onClick={() => setShowAddModal(true)}
        >
          + Add New Route
        </button>
      </div>

      {/* Routes Table */}
      <div className="admin-section-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Code & Route</th>
                <th>Origin & Destination</th>
                <th>Via Areas</th>
                <th>Stops</th>
                <th>Status</th>
                <th>Assigned Fleet</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRoutes.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    No routes found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredRoutes.map((route) => {
                  const stopsCount = route.totalStops || (Array.isArray(route.stops) ? route.stops.length : Object.keys(route.stops || {}).length)

                  return (
                    <tr key={route.id}>
                      <td>
                        <span className="admin-code-tag" style={{ fontSize: "12px", fontWeight: "700" }}>
                          {route.routeNumber || route.id}
                        </span>
                        <div style={{ fontWeight: "600", color: "var(--text-main)", marginTop: "3px" }}>
                          {route.routeName || route.name}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: "13px", fontWeight: "500" }}>{route.origin}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-muted)", display: "flex", alignItems: "center", gap: "4px" }}>
                          <span>↓</span> {route.destination}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: "12px", color: "var(--text-light)", maxWidth: "160px" }}>
                          {route.via || "Direct"}
                        </div>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="admin-badge-interactive"
                          onClick={() => setManagingStopsRoute(route)}
                          title="Click to view/edit stops sequence"
                        >
                          📍 {stopsCount} Stops
                        </button>
                      </td>
                      <td>
                        <span className={`badge-status ${route.status === "active" ? "badge-success" : "badge-danger"}`}>
                          <span className={`status-dot ${route.status === "active" ? "green" : "red"}`}></span>
                          {route.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        {route.assignedBusId || route.busId ? (
                          <div style={{ fontSize: "12px" }}>
                            <div>Bus: {route.assignedBusId || route.busId}</div>
                            {route.driver && <div style={{ color: "var(--text-light)" }}>Driver: {route.driver}</div>}
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Unassigned</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => setManagingStopsRoute(route)}
                          >
                            Stops
                          </button>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => setEditingRoute({ ...route })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={route.status === "active" ? "admin-btn-danger" : "admin-btn-secondary"}
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleToggleRouteStatus(route)}
                            disabled={submitting}
                          >
                            {route.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleDeleteRoute(route)}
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

      {/* Edit Route Modal */}
      {editingRoute && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Edit Route Details</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditingRoute(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveRouteEdit} className="admin-form">
              <div className="admin-form-group">
                <label>Route ID</label>
                <input
                  type="text"
                  disabled
                  value={editingRoute.id}
                  className="admin-input input-disabled"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Route Number / Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. C-19"
                    value={editingRoute.routeNumber || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, routeNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Route Display Name</label>
                  <input
                    type="text"
                    placeholder="e.g. Alkapuri – KPGU Campus"
                    value={editingRoute.routeName || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, routeName: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Origin *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sayajigunj"
                    value={editingRoute.origin || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, origin: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Destination</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. KPGU University Campus"
                    value={editingRoute.destination || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, destination: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Via Key Landmarks</label>
                  <input
                    type="text"
                    placeholder="e.g. Fatehgunj, Akota"
                    value={editingRoute.via || ""}
                    onChange={(e) => setEditingRoute({ ...editingRoute, via: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Status</label>
                  <select
                    value={editingRoute.status || "active"}
                    onChange={(e) => setEditingRoute({ ...editingRoute, status: e.target.value })}
                    className="admin-input"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setEditingRoute(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Route"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Route Modal */}
      {showAddModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Create New Transit Corridor</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAddModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateRoute} className="admin-form">
              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Route ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. route-19 (Auto if empty)"
                    value={newRoute.id}
                    onChange={(e) => setNewRoute({ ...newRoute, id: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Route Code *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. C-19"
                    value={newRoute.routeNumber}
                    onChange={(e) => setNewRoute({ ...newRoute, routeNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Origin Area *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Gotri Road"
                    value={newRoute.origin}
                    onChange={(e) => setNewRoute({ ...newRoute, origin: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Destination</label>
                  <input
                    type="text"
                    required
                    value={newRoute.destination}
                    onChange={(e) => setNewRoute({ ...newRoute, destination: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-group">
                <label>Via Landmarks / Intermediate Areas</label>
                <input
                  type="text"
                  placeholder="e.g. Hari Nagar, Vasna Road"
                  value={newRoute.via}
                  onChange={(e) => setNewRoute({ ...newRoute, via: e.target.value })}
                  className="admin-input"
                />
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Creating..." : "Create Route"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sequence-Preserving Stops Manager Modal */}
      {managingStopsRoute && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card admin-modal-wide">
            <div className="admin-modal-header">
              <div>
                <h3>Sequence Stops Manager</h3>
                <p style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "2px" }}>
                  Route: <strong>{managingStopsRoute.routeNumber}</strong> ({managingStopsRoute.origin} → {managingStopsRoute.destination})
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setManagingStopsRoute(null)}
              >
                ×
              </button>
            </div>

            {/* Existing Ordered Stops Sequence */}
            <div className="stops-sequence-list" style={{ maxHeight: "320px", overflowY: "auto", margin: "16px 0" }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: "50px" }}>Seq</th>
                    <th>Stop Name</th>
                    <th>Latitude</th>
                    <th>Longitude</th>
                    <th style={{ width: "120px" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {currentStopsList.length === 0 ? (
                    <tr>
                      <td colSpan="5" style={{ textAlign: "center", padding: "16px", color: "var(--text-muted)" }}>
                        No stops configured for this corridor.
                      </td>
                    </tr>
                  ) : (
                    currentStopsList.map((st, index) => {
                      const isEditingThis = editingStop?.id === st.id

                      return (
                        <tr key={st.id || index}>
                          <td>
                            <span className="sequence-badge">{index + 1}</span>
                          </td>
                          <td>
                            {isEditingThis ? (
                              <input
                                type="text"
                                value={editingStop.name}
                                onChange={(e) => setEditingStop({ ...editingStop, name: e.target.value })}
                                className="admin-input admin-input-compact"
                              />
                            ) : (
                              <div style={{ fontWeight: index === 0 || index === currentStopsList.length - 1 ? "700" : "500" }}>
                                {st.name}
                                {index === 0 && <span className="stop-tag-origin">Origin</span>}
                                {index === currentStopsList.length - 1 && <span className="stop-tag-dest">Destination</span>}
                              </div>
                            )}
                          </td>
                          <td>
                            {isEditingThis ? (
                              <input
                                type="number"
                                step="0.0001"
                                value={editingStop.lat}
                                onChange={(e) => setEditingStop({ ...editingStop, lat: e.target.value })}
                                className="admin-input admin-input-compact"
                              />
                            ) : (
                              <span style={{ fontFamily: "monospace", fontSize: "12px" }}>
                                {Number(st.lat || st.latitude)?.toFixed(4)}
                              </span>
                            )}
                          </td>
                          <td>
                            {isEditingThis ? (
                              <input
                                type="number"
                                step="0.0001"
                                value={editingStop.lng}
                                onChange={(e) => setEditingStop({ ...editingStop, lng: e.target.value })}
                                className="admin-input admin-input-compact"
                              />
                            ) : (
                              <span style={{ fontFamily: "monospace", fontSize: "12px" }}>
                                {Number(st.lng || st.longitude)?.toFixed(4)}
                              </span>
                            )}
                          </td>
                          <td>
                            {isEditingThis ? (
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button
                                  type="button"
                                  className="admin-btn-primary"
                                  style={{ padding: "2px 6px", fontSize: "11px" }}
                                  onClick={handleSaveStopEdit}
                                  disabled={submitting}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  style={{ padding: "2px 6px", fontSize: "11px" }}
                                  onClick={() => setEditingStop(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: "4px" }}>
                                <button
                                  type="button"
                                  className="admin-btn-secondary"
                                  style={{ padding: "2px 6px", fontSize: "11px" }}
                                  onClick={() => setEditingStop({ ...st })}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="admin-btn-danger"
                                  style={{ padding: "2px 6px", fontSize: "11px" }}
                                  onClick={() => handleDeleteStop(st.id, st.name)}
                                  disabled={submitting || currentStopsList.length <= 2}
                                  title={currentStopsList.length <= 2 ? "A route must retain at least 2 stops" : "Delete stop"}
                                >
                                  Del
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Add New Stop Form */}
            <div className="add-stop-inline-card">
              <h4 style={{ fontSize: "14px", marginBottom: "8px" }}>+ Append Next Stop to Sequence</h4>
              <form onSubmit={handleAddStop} className="admin-form-row" style={{ alignItems: "flex-end" }}>
                <div className="admin-form-group" style={{ flex: 2 }}>
                  <label>Stop Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Lalbaug Bridge"
                    value={newStop.name}
                    onChange={(e) => setNewStop({ ...newStop, name: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group" style={{ flex: 1 }}>
                  <label>Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={newStop.lat}
                    onChange={(e) => setNewStop({ ...newStop, lat: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group" style={{ flex: 1 }}>
                  <label>Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={newStop.lng}
                    onChange={(e) => setNewStop({ ...newStop, lng: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <button
                  type="submit"
                  className="admin-btn-primary"
                  style={{ height: "40px", marginBottom: "2px" }}
                  disabled={submitting}
                >
                  {submitting ? "Adding..." : "+ Add Stop"}
                </button>
              </form>
            </div>

            <div className="admin-modal-actions" style={{ marginTop: "16px" }}>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setManagingStopsRoute(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default RouteManagement
