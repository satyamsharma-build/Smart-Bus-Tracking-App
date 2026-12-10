// =============================================
// ADMIN: DRIVER MANAGEMENT
// =============================================
// Full CRUD for drivers, synced with Users where appropriate.
// Configure name, phone, email, status, and linked user account.
// =============================================

import { useState, useMemo } from "react"
import { createDriver, updateDriver, deleteDriver } from "../../services/adminService"

function DriverManagement({ drivers = [], buses = [], routes = [], users = [] }) {
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [editingDriver, setEditingDriver] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newDriver, setNewDriver] = useState({
    id: "",
    name: "",
    email: "",
    phone: "",
    status: "active",
    userId: "",
    busId: "",
    routeId: "",
  })

  const [feedback, setFeedback] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const showNotification = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 5000)
  }

  // Candidates for driver linking
  const candidateUsers = useMemo(() => {
    return users.filter((u) => u.role === "driver" || u.role === "staff" || u.role === "student")
  }, [users])

  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      const matchStatus = statusFilter === "all" || d.status === statusFilter
      const query = search.toLowerCase().trim()
      const matchSearch =
        !query ||
        d.name?.toLowerCase().includes(query) ||
        d.phone?.toLowerCase().includes(query) ||
        d.email?.toLowerCase().includes(query) ||
        d.id?.toLowerCase().includes(query)
      return matchStatus && matchSearch
    })
  }, [drivers, statusFilter, search])

  // Save Edit
  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingDriver) return
    setSubmitting(true)
    try {
      await updateDriver(editingDriver.id, {
        name: editingDriver.name,
        phone: editingDriver.phone,
        email: editingDriver.email,
        status: editingDriver.status,
        userId: editingDriver.userId || "",
        assignedBusId: editingDriver.assignedBusId || "",
        assignedRouteId: editingDriver.assignedRouteId || "",
      })
      showNotification("success", `Driver '${editingDriver.name}' updated successfully.`)
      setEditingDriver(null)
    } catch (err) {
      showNotification("error", err.message || "Failed to update driver.")
    } finally {
      setSubmitting(false)
    }
  }

  // Toggle Status
  const handleToggleStatus = async (driver) => {
    const nextStatus = driver.status === "active" ? "inactive" : "active"
    setSubmitting(true)
    try {
      await updateDriver(driver.id, { status: nextStatus })
      showNotification("success", `Driver '${driver.name}' status set to ${nextStatus}.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to update driver status.")
    } finally {
      setSubmitting(false)
    }
  }

  // Delete Driver
  const handleDelete = async (driver) => {
    if (!window.confirm(`Are you sure you want to remove Driver '${driver.name}' (${driver.id})?`)) {
      return
    }
    setSubmitting(true)
    try {
      await deleteDriver(driver.id)
      showNotification("success", `Driver '${driver.name}' removed successfully.`)
    } catch (err) {
      showNotification("error", err.message || "Failed to delete driver.")
    } finally {
      setSubmitting(false)
    }
  }

  // Create Driver
  const handleCreateDriver = async (e) => {
    e.preventDefault()
    if (!newDriver.name?.trim()) {
      showNotification("error", "Driver name is required.")
      return
    }
    setSubmitting(true)
    try {
      await createDriver(newDriver)
      showNotification("success", `Driver '${newDriver.name}' registered successfully.`)
      setShowAddModal(false)
      setNewDriver({
        id: "",
        name: "",
        email: "",
        phone: "",
        status: "active",
        userId: "",
        busId: "",
        routeId: "",
      })
    } catch (err) {
      showNotification("error", err.message || "Failed to create driver.")
    } finally {
      setSubmitting(false)
    }
  }

  // When selecting a linked user during creation, auto-populate email and name if empty
  const handleUserSelect = (uid, isEdit = false) => {
    const matched = users.find((u) => u.uid === uid)
    if (isEdit) {
      setEditingDriver((prev) => ({
        ...prev,
        userId: uid,
        email: prev.email || matched?.email || "",
      }))
    } else {
      setNewDriver((prev) => ({
        ...prev,
        userId: uid,
        name: prev.name || matched?.name || "",
        email: prev.email || matched?.email || "",
        phone: prev.phone || matched?.phone || "",
      }))
    }
  }

  return (
    <div className="admin-drivers-view">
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
              placeholder="Search by driver name, phone, email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-input"
            />
          </div>

          <div className="admin-filter-pills">
            {["all", "active", "standby", "inactive"].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-pill ${statusFilter === st ? "active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
                <span className="pill-count">
                  {st === "all" ? drivers.length : drivers.filter((d) => d.status === st).length}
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
          + Add New Driver
        </button>
      </div>

      {/* Drivers Table */}
      <div className="admin-section-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Driver Name & ID</th>
                <th>Contact Details</th>
                <th>Status</th>
                <th>Linked User Account</th>
                <th>Assigned Bus</th>
                <th>Assigned Route</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDrivers.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    No drivers found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredDrivers.map((driver) => {
                  const assignedBus = buses.find((b) => b.id === driver.assignedBusId)
                  const assignedRoute = routes.find((r) => r.id === driver.assignedRouteId)
                  const linkedUser = users.find((u) => u.uid === driver.userId || u.email === driver.email)

                  return (
                    <tr key={driver.id}>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)" }}>
                          {driver.name}
                        </div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)", fontFamily: "monospace" }}>
                          ID: {driver.id}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: "13px" }}>{driver.phone || "—"}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-light)" }}>
                          {driver.email || "—"}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`badge-status ${
                            driver.status === "active"
                              ? "badge-success"
                              : driver.status === "standby"
                              ? "badge-warning"
                              : "badge-danger"
                          }`}
                        >
                          <span
                            className={`status-dot ${
                              driver.status === "active"
                                ? "green"
                                : driver.status === "standby"
                                ? "amber"
                                : "red"
                            }`}
                          ></span>
                          {driver.status ? driver.status.charAt(0).toUpperCase() + driver.status.slice(1) : "Active"}
                        </span>
                      </td>
                      <td>
                        {linkedUser ? (
                          <div>
                            <span className="admin-code-tag">{linkedUser.name}</span>
                            <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                              {linkedUser.email}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Not Linked</span>
                        )}
                      </td>
                      <td>
                        {assignedBus ? (
                          <div>
                            <span style={{ fontWeight: "600", color: "var(--primary)" }}>
                              {assignedBus.busNumber || assignedBus.id}
                            </span>
                            <div style={{ fontSize: "11px", color: "var(--text-light)" }}>
                              Cap: {assignedBus.capacity}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>Unassigned</span>
                        )}
                      </td>
                      <td>
                        {assignedRoute ? (
                          <div>
                            <span style={{ fontWeight: "600" }}>{assignedRoute.routeNumber}</span>
                            <div style={{ fontSize: "12px", color: "var(--text-muted)" }}>
                              {assignedRoute.origin}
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
                            onClick={() => setEditingDriver({ ...driver })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={driver.status === "active" ? "admin-btn-danger" : "admin-btn-secondary"}
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleToggleStatus(driver)}
                            disabled={submitting}
                          >
                            {driver.status === "active" ? "Deactivate" : "Activate"}
                          </button>
                          <button
                            type="button"
                            className="admin-btn-danger"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleDelete(driver)}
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

      {/* Edit Driver Modal */}
      {editingDriver && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Edit Driver Profile</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditingDriver(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="admin-form">
              <div className="admin-form-group">
                <label>Driver ID</label>
                <input
                  type="text"
                  disabled
                  value={editingDriver.id}
                  className="admin-input input-disabled"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editingDriver.name || ""}
                    onChange={(e) => setEditingDriver({ ...editingDriver, name: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Status</label>
                  <select
                    value={editingDriver.status || "active"}
                    onChange={(e) => setEditingDriver({ ...editingDriver, status: e.target.value })}
                    className="admin-input"
                  >
                    <option value="active">Active</option>
                    <option value="standby">Standby</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    placeholder="+91-9800000000"
                    value={editingDriver.phone || ""}
                    onChange={(e) => setEditingDriver({ ...editingDriver, phone: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="driver@bustracker.app"
                    value={editingDriver.email || ""}
                    onChange={(e) => setEditingDriver({ ...editingDriver, email: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-group">
                <label>Link with User Account (Avoids Duplicates)</label>
                <select
                  value={editingDriver.userId || ""}
                  onChange={(e) => handleUserSelect(e.target.value, true)}
                  className="admin-input"
                >
                  <option value="">None (Independent record)</option>
                  {candidateUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} ({u.email}) – Role: {u.role}
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Assigned Bus</label>
                  <select
                    value={editingDriver.assignedBusId || ""}
                    onChange={(e) => setEditingDriver({ ...editingDriver, assignedBusId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.busNumber || b.id} (Cap: {b.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Assigned Route</label>
                  <select
                    value={editingDriver.assignedRouteId || ""}
                    onChange={(e) => setEditingDriver({ ...editingDriver, assignedRouteId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.routeNumber} – {r.origin}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setEditingDriver(null)}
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

      {/* Add Driver Modal */}
      {showAddModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Register New Driver</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAddModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateDriver} className="admin-form">
              <div className="admin-form-group">
                <label>Link to Existing User Account (Optional)</label>
                <select
                  value={newDriver.userId}
                  onChange={(e) => handleUserSelect(e.target.value, false)}
                  className="admin-input"
                >
                  <option value="">Create without linking / Manual entry</option>
                  {candidateUsers.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Driver ID (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. driver-25 (Auto if empty)"
                    value={newDriver.id}
                    onChange={(e) => setNewDriver({ ...newDriver, id: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Suresh Patel"
                    value={newDriver.name}
                    onChange={(e) => setNewDriver({ ...newDriver, name: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Phone Number</label>
                  <input
                    type="text"
                    placeholder="+91-9800000000"
                    value={newDriver.phone}
                    onChange={(e) => setNewDriver({ ...newDriver, phone: e.target.value })}
                    className="admin-input"
                  />
                </div>

                <div className="admin-form-group">
                  <label>Email Address</label>
                  <input
                    type="email"
                    placeholder="suresh@bustracker.app"
                    value={newDriver.email}
                    onChange={(e) => setNewDriver({ ...newDriver, email: e.target.value })}
                    className="admin-input"
                  />
                </div>
              </div>

              <div className="admin-form-group">
                <label>Status</label>
                <select
                  value={newDriver.status}
                  onChange={(e) => setNewDriver({ ...newDriver, status: e.target.value })}
                  className="admin-input"
                >
                  <option value="active">Active</option>
                  <option value="standby">Standby</option>
                  <option value="inactive">Inactive</option>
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
                  {submitting ? "Registering..." : "Register Driver"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default DriverManagement
