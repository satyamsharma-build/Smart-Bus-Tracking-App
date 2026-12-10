// =============================================
// ADMIN: BUS MANAGEMENT
// =============================================
// Full CRUD for fleet buses.
// Configure capacity, registration number, route, driver, and status.
// =============================================

import { useState, useMemo } from "react"
import { createBus, updateBus, deleteBus } from "../../services/adminService"
import { useAllBusOccupancies, sanitizeOccupancy } from "../../services/occupancyService"

function BusManagement({ buses = [], routes = [], drivers = [] }) {
  const { occupancyMap } = useAllBusOccupancies()
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [editingBus, setEditingBus] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newBus, setNewBus] = useState({
    id: "",
    busNumber: "",
    registrationNumber: "",
    capacity: 40,
    status: "active",
    routeId: "",
    driverId: "",
  })

  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const showNotification = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 5000)
  }

  const filteredBuses = useMemo(() => {
    return buses.filter((b) => {
      const matchStatus = statusFilter === "all" || b.status === statusFilter
      const query = search.toLowerCase().trim()
      const matchSearch =
        !query ||
        b.busNumber?.toLowerCase().includes(query) ||
        b.registrationNumber?.toLowerCase().includes(query) ||
        b.id?.toLowerCase().includes(query)
      return matchStatus && matchSearch
    })
  }, [buses, statusFilter, search])

  // Save Edit
  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingBus) return
    setSubmitting(true)
    try {
      await updateBus(editingBus.id, {
        busNumber: editingBus.busNumber,
        registrationNumber: editingBus.registrationNumber,
        capacity: editingBus.capacity,
        status: editingBus.status,
        routeId: editingBus.routeId || "",
        driverId: editingBus.driverId || "",
      })
      showNotification("success", `Bus '${editingBus.busNumber}' updated successfully.`)
      setEditingBus(null)
    } catch (err) {
      showNotification("error", err.message || "Failed to update bus.")
    } finally {
      setSubmitting(false)
    }
  }

  // Toggle Deactivate / Activate
  const handleToggleStatus = async (bus) => {
    const nextStatus = bus.status === "active" ? "inactive" : "active"
    setSubmitting(true)
    try {
      await updateBus(bus.id, { status: nextStatus })
      showNotification("success", `Bus '${bus.busNumber || bus.id}' status set to ${nextStatus}.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to update status.")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Delete
  const handleDelete = async (bus) => {
    if (!window.confirm(`Are you sure you want to remove Bus '${bus.busNumber || bus.id}' from the fleet?`)) {
      return
    }
    setSubmitting(true)
    try {
      await deleteBus(bus.id)
      showNotification("success", `Bus '${bus.busNumber || bus.id}' removed successfully.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to delete bus.")
    } finally {
      setSubmitting(false)
    }
  }

  // Create New Bus
  const handleCreateBus = async (e) => {
    e.preventDefault()
    if (!newBus.busNumber?.trim()) {
      showNotification("error", "Bus number / registration is required.")
      return
    }
    setSubmitting(true)
    try {
      await createBus(newBus)
      showNotification("success", `Bus '${newBus.busNumber}' added to fleet.`)
      setShowAddModal(false)
      setNewBus({
        id: "",
        busNumber: "",
        registrationNumber: "",
        capacity: 40,
        status: "active",
        routeId: "",
        driverId: "",
      })
    } catch (err) {
      showNotification("error", err.message || "Failed to add bus.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-buses-view">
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
              placeholder="Search by bus number or registration..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-input"
            />
          </div>

          <div className="admin-filter-pills">
            {["all", "active", "maintenance", "inactive"].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
                <span className="pill-count">
                  {st === "all" ? buses.length : buses.filter((b) => b.status === st).length}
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
          + Add New Bus
        </button>
      </div>

      {/* Buses Table */}
      <div className="admin-section-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Bus Identifier</th>
                <th>Registration</th>
                <th>Occupancy / Seats</th>
                <th>Status</th>
                <th>Assigned Route</th>
                <th>Assigned Driver</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredBuses.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    No buses found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredBuses.map((bus) => {
                  const assignedRoute = routes.find((r) => r.id === bus.routeId)
                  const assignedDriver = drivers.find((d) => d.id === bus.driverId)
                  const occ = occupancyMap[bus.id] || occupancyMap[bus.busNumber] || sanitizeOccupancy(bus, bus.capacity)

                  return (
                    <tr key={bus.id}>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)" }}>
                          {bus.busNumber || bus.id}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)", fontFamily: "monospace" }}>
                          ID: {bus.id}
                        </div>
                      </td>
                      <td>
                        <span className="admin-code-tag">
                          {bus.registrationNumber || bus.busNumber || "—"}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)", display: "flex", alignItems: "center", gap: "6px" }}>
                          <span>{occ.currentOccupancy} / {occ.capacity}</span>
                          <span className={`occupancy-status-dot-sm ${occ.statusVariant}`} title={occ.statusText}></span>
                        </div>
                        <div style={{ fontSize: "11px", color: occ.availableSeats > 0 ? "var(--success)" : "var(--danger)", fontWeight: "500" }}>
                          {occ.availableSeats} available
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge-status ${
                            bus.status === "active"
                              ? "badge-success"
                              : bus.status === "maintenance"
                              ? "badge-warning"
                              : "badge-danger"
                          }`}
                        >
                          <span
                            className={`status-dot ${
                              bus.status === "active"
                                ? "green"
                                : bus.status === "maintenance"
                                ? "amber"
                                : "red"
                            }`}
                          ></span>
                          {bus.status ? bus.status.charAt(0).toUpperCase() + bus.status.slice(1) : "Unknown"}
                        </span>
                      </td>
                      <td>
                        {assignedRoute ? (
                          <div>
                            <span style={{ fontWeight: "600", color: "var(--primary)" }}>
                              {assignedRoute.routeNumber}
                            </span>
                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              {assignedRoute.origin}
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
                            <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                              {assignedDriver.phone}
                            </div>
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
                            onClick={() => setEditingBus({ ...bus })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={bus.status === "active" ? "admin-btn-danger" : "admin-btn-secondary"}
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleToggleStatus(bus)}
                            disabled={submitting}
                          >
                            {bus.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleDelete(bus)}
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

      {/* Edit Bus Modal */}
      {editingBus && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Edit Bus Details</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditingBus(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="admin-form">
              <div className="admin-form-group">
                <label>Bus ID</label>
                <input
                  type="text"
                  disabled
                  value={editingBus.id}
                  className="admin-input input-disabled"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Bus Display Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. GJ-06-AB-1001"
                    value={editingBus.busNumber || ""}
                    onChange={(e) => setEditingBus({ ...editingBus, busNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Registration Number</label>
                  <input
                    type="text"
                    placeholder="e.g. GJ06AB1001"
                    value={editingBus.registrationNumber || ""}
                    onChange={(e) => setEditingBus({ ...editingBus, registrationNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Seating Capacity</label>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={editingBus.capacity || 40}
                    onChange={(e) => setEditingBus({ ...editingBus, capacity: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Fleet Status</label>
                  <select
                    value={editingBus.status || "active"}
                    onChange={(e) => setEditingBus({ ...editingBus, status: e.target.value })}
                    className="admin-input"
                  >
                    <option value="active">Active (In Service)</option>
                    <option value="maintenance">Under Maintenance</option>
                    <option value="inactive">Inactive / Retired</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Assign Route</label>
                  <select
                    value={editingBus.routeId || ""}
                    onChange={(e) => setEditingBus({ ...editingBus, routeId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">No Route Assigned</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.routeNumber} – {r.origin}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Assign Driver</label>
                  <select
                    value={editingBus.driverId || ""}
                    onChange={(e) => setEditingBus({ ...editingBus, driverId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">No Driver Assigned</option>
                    {drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.phone || d.id})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setEditingBus(null)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="admin-btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Bus Modal */}
      {showAddModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Add New Bus to Fleet</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAddModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateBus} className="admin-form">
              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Bus ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. bus-25 (Auto-generated if empty)"
                    value={newBus.id}
                    onChange={(e) => setNewBus({ ...newBus, id: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Bus Display Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. GJ-06-AB-1025"
                    value={newBus.busNumber}
                    onChange={(e) => setNewBus({ ...newBus, busNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Registration Number</label>
                  <input
                    type="text"
                    placeholder="e.g. GJ06AB1025"
                    value={newBus.registrationNumber}
                    onChange={(e) => setNewBus({ ...newBus, registrationNumber: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Capacity (Seats)</label>
                  <input
                    type="number"
                    min="10"
                    max="100"
                    value={newBus.capacity}
                    onChange={(e) => setNewBus({ ...newBus, capacity: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-group">
                <label>Status</label>
                <select
                  value={newBus.status}
                  onChange={(e) => setNewBus({ ...newBus, status: e.target.value })}
                  className="admin-input"
                >
                  <option value="active">Active (In Service)</option>
                  <option value="maintenance">Under Maintenance</option>
                  <option value="inactive">Inactive / Retired</option>
                </select>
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
                  {submitting ? "Adding..." : "Add Bus"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default BusManagement
