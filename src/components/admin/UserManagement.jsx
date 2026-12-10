// =============================================
// ADMIN: USER MANAGEMENT (FIRESTORE)
// =============================================
// Full CRUD, search, role filtering, role changes, and activation/deactivation.
// Guard: Protects the last active admin account from being removed or deactivated.
// Connects dynamically to Firestore users collection.
// =============================================

import { useState, useMemo } from "react"
import { updateUserByAdmin, createUserByAdmin } from "../../services/adminService"
import { ROLES, normalizeRole, roleLabel } from "../../data/roles"

function UserManagement({ users = [], routes = [], buses = [], loading = false, error = null }) {
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [editingUser, setEditingUser] = useState(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    role: ROLES.USER,
    phone: "",
    status: "active",
    busId: "",
    routeId: "",
  })

  const [feedback, setFeedback] = useState(null) // { type: "success" | "error", message: string }
  const [submitting, setSubmitting] = useState(false)

  const showNotification = (type, message) => {
    setFeedback({ type, message })
    setTimeout(() => {
      setFeedback((prev) => (prev?.message === message ? null : prev))
    }, 5000)
  }

  // Filtered users list
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const normalized = normalizeRole(u.role)
      const matchRole = roleFilter === "all" || normalized === roleFilter || u.role === roleFilter
      const query = search.toLowerCase().trim()
      const matchSearch =
        !query ||
        u.name?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query) ||
        u.phone?.toLowerCase().includes(query) ||
        u.uid?.toLowerCase().includes(query) ||
        (u.busId && u.busId.toLowerCase().includes(query)) ||
        (u.routeId && u.routeId.toLowerCase().includes(query))
      return matchRole && matchSearch
    })
  }, [users, roleFilter, search])

  // Handle Edit Save
  const handleSaveEdit = async (e) => {
    e.preventDefault()
    if (!editingUser) return
    setSubmitting(true)
    try {
      await updateUserByAdmin(
        editingUser.uid,
        {
          name: editingUser.name,
          phone: editingUser.phone || "",
          role: normalizeRole(editingUser.role),
          status: editingUser.status,
          busId: editingUser.busId || null,
          routeId: editingUser.routeId || null,
          assignedBusId: editingUser.busId || "",
          assignedRouteId: editingUser.routeId || "",
        },
        users
      )
      showNotification("success", `User '${editingUser.name}' updated successfully in Firestore.`)
      setEditingUser(null)
    } catch (err) {
      showNotification("error", err.message || "Failed to update user profile.")
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Toggle Status (Activate / Deactivate)
  const handleToggleStatus = async (user) => {
    const nextStatus = user.status === "active" ? "inactive" : "active"
    setSubmitting(true)
    try {
      await updateUserByAdmin(
        user.uid,
        { status: nextStatus },
        users
      )
      showNotification("success", `User '${user.name}' is now ${nextStatus}.`)
    } catch (err) {
      showNotification("error", err.message || `Failed to set status to ${nextStatus}.`)
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Add New User
  const handleCreateUser = async (e) => {
    e.preventDefault()
    if (!newUser.name.trim() || !newUser.email.trim()) {
      showNotification("error", "Name and email are required.")
      return
    }
    setSubmitting(true)
    try {
      await createUserByAdmin({
        ...newUser,
        role: normalizeRole(newUser.role),
        busId: newUser.busId || null,
        routeId: newUser.routeId || null,
      })
      showNotification("success", `User '${newUser.name}' created successfully in Firestore.`)
      setShowAddModal(false)
      setNewUser({
        name: "",
        email: "",
        role: ROLES.USER,
        phone: "",
        status: "active",
        busId: "",
        routeId: "",
      })
    } catch (err) {
      showNotification("error", err.message || "Failed to create user.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="admin-users-view">
      {/* Feedback Banner */}
      {feedback && (
        <div className={`admin-alert ${feedback.type === "success" ? "admin-alert-success" : "admin-alert-danger"}`}>
          <span>{feedback.message}</span>
          <button type="button" className="alert-close-btn" onClick={() => setFeedback(null)}>
            ×
          </button>
        </div>
      )}

      {/* Top Controls Bar */}
      <div className="admin-toolbar">
        <div className="admin-toolbar-left">
          <div className="admin-search-box">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search by name, email, phone, UID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="admin-input"
            />
          </div>

          <div className="admin-filter-pills">
            {["all", ROLES.USER, ROLES.DRIVER, ROLES.ADMIN].map((r) => (
              <button
                key={r}
                type="button"
                className={`filter-pill ${roleFilter === r ? "active" : ""}`}
                onClick={() => setRoleFilter(r)}
              >
                {r === "all" ? "All Users" : roleLabel(r)}
                <span className="pill-count">
                  {r === "all"
                    ? users.length
                    : users.filter((u) => normalizeRole(u.role) === r).length}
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
          + Add New User
        </button>
      </div>

      {/* Users Table */}
      <div className="admin-section-card">
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User Details</th>
                <th>Role</th>
                <th>Status</th>
                <th>Contact</th>
                <th>Assignments</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "48px 20px" }}>
                    <div className="spinner" style={{ margin: "0 auto 12px auto" }}></div>
                    <div style={{ color: "var(--text-light)", fontSize: "14px" }}>Loading users from Firestore...</div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "36px 20px", color: "var(--danger, #ef4444)" }}>
                    <div style={{ fontWeight: 600, fontSize: "15px", marginBottom: "6px" }}>
                      ⚠️ Failed to load users from Firestore
                    </div>
                    <div style={{ fontSize: "13px", opacity: 0.85 }}>{error.message || String(error)}</div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "40px 20px", color: "var(--text-muted)" }}>
                    <div style={{ fontSize: "28px", marginBottom: "8px" }}>👥</div>
                    <div style={{ fontWeight: 600, fontSize: "14px", color: "var(--text-main)" }}>No users registered yet</div>
                    <div style={{ fontSize: "12px", color: "var(--text-light)" }}>New accounts created via registration will appear here automatically.</div>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: "center", padding: "32px", color: "var(--text-muted)" }}>
                    No users found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const hasAssignments = Boolean(u.busId || u.routeId || u.assignedBusId || u.assignedRouteId)
                  return (
                    <tr key={u.uid}>
                      <td>
                        <div style={{ fontWeight: "600", color: "var(--text-main)" }}>{u.name || "Unnamed"}</div>
                        <div style={{ fontSize: "12px", color: "var(--text-light)" }}>{u.email}</div>
                        <div style={{ fontSize: "11px", color: "var(--text-light)", fontFamily: "monospace" }}>
                          UID: {u.uid ? `${u.uid.slice(0, 14)}...` : "—"}
                        </div>
                      </td>
                      <td>
                        <span className={`badge-role badge-role-${normalizeRole(u.role)}`}>
                          {roleLabel(u.role)}
                        </span>
                      </td>
                      <td>
                        <span className={`badge-status ${u.status === "active" ? "badge-success" : "badge-danger"}`}>
                          <span className={`status-dot ${u.status === "active" ? "green" : "red"}`}></span>
                          {u.status === "active" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontSize: "13px" }}>{u.phone || "—"}</div>
                      </td>
                      <td>
                        {hasAssignments ? (
                          <div style={{ fontSize: "12px", lineHeight: "1.5" }}>
                            {(u.busId || u.assignedBusId) && (
                              <div>
                                <span style={{ color: "var(--text-light)" }}>Bus: </span>
                                <strong>{u.busId || u.assignedBusId}</strong>
                              </div>
                            )}
                            {(u.routeId || u.assignedRouteId) && (
                              <div>
                                <span style={{ color: "var(--text-light)" }}>Route: </span>
                                <strong>{u.routeId || u.assignedRouteId}</strong>
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: "var(--text-light)", fontSize: "12px" }}>—</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: "flex", gap: "6px" }}>
                          <button
                            type="button"
                            className="admin-btn-secondary"
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => setEditingUser({
                              ...u,
                              busId: u.busId ?? u.assignedBusId ?? "",
                              routeId: u.routeId ?? u.assignedRouteId ?? "",
                            })}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className={u.status === "active" ? "admin-btn-danger" : "admin-btn-secondary"}
                            style={{ padding: "4px 8px", fontSize: "12px" }}
                            onClick={() => handleToggleStatus(u)}
                            disabled={submitting}
                          >
                            {u.status === "active" ? "Deactivate" : "Activate"}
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

      {/* Edit User Modal */}
      {editingUser && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Edit User Profile</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditingUser(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="admin-form">
              <div className="admin-form-group">
                <label>Full Name</label>
                <input
                  type="text"
                  required
                  value={editingUser.name || ""}
                  onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                  className="admin-input"
                />
              </div>

              <div className="admin-form-group">
                <label>Email (Authentication ID)</label>
                <input
                  type="email"
                  disabled
                  value={editingUser.email || ""}
                  className="admin-input input-disabled"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Role</label>
                  <select
                    value={normalizeRole(editingUser.role)}
                    onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value })}
                    className="admin-input"
                  >
                    <option value={ROLES.USER}>User</option>
                    <option value={ROLES.DRIVER}>Driver</option>
                    <option value={ROLES.ADMIN}>Administrator</option>
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Account Status</label>
                  <select
                    value={editingUser.status || "active"}
                    onChange={(e) => setEditingUser({ ...editingUser, status: e.target.value })}
                    className="admin-input"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  placeholder="+91-9800000000"
                  value={editingUser.phone || ""}
                  onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                  className="admin-input"
                />
              </div>

              {/* Assignment controls for driver / fleet assignment */}
              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Assigned Bus</label>
                  <select
                    value={editingUser.busId || editingUser.assignedBusId || ""}
                    onChange={(e) => setEditingUser({ ...editingUser, busId: e.target.value || null, assignedBusId: e.target.value || "" })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.busNumber || b.id}>
                        {b.busNumber || b.id} (Cap: {b.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Assigned Route</label>
                  <select
                    value={editingUser.routeId || editingUser.assignedRouteId || ""}
                    onChange={(e) => setEditingUser({ ...editingUser, routeId: e.target.value || null, assignedRouteId: e.target.value || "" })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.routeNumber || r.id}>
                        {r.routeNumber} – {r.origin || r.source}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="admin-btn-secondary"
                  onClick={() => setEditingUser(null)}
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

      {/* Add User Modal */}
      {showAddModal && (
        <div className="admin-modal-overlay">
          <div className="admin-modal-card">
            <div className="admin-modal-header">
              <h3>Add New User Account</h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowAddModal(false)}
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="admin-form">
              <div className="admin-form-group">
                <label>Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Patel"
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="admin-input"
                />
              </div>

              <div className="admin-form-group">
                <label>Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. rahul@gmail.com"
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="admin-input"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="admin-input"
                  >
                    <option value={ROLES.USER}>User</option>
                    <option value={ROLES.DRIVER}>Driver</option>
                    <option value={ROLES.ADMIN}>Administrator</option>
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Status</label>
                  <select
                    value={newUser.status}
                    onChange={(e) => setNewUser({ ...newUser, status: e.target.value })}
                    className="admin-input"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="admin-form-group">
                <label>Phone Number</label>
                <input
                  type="text"
                  placeholder="9876543210"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="admin-input"
                />
              </div>

              <div className="admin-form-row">
                <div className="admin-form-group">
                  <label>Assigned Bus (Optional)</label>
                  <select
                    value={newUser.busId || ""}
                    onChange={(e) => setNewUser({ ...newUser, busId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.busNumber || b.id}>
                        {b.busNumber || b.id} (Cap: {b.capacity})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="admin-form-group">
                  <label>Assigned Route (Optional)</label>
                  <select
                    value={newUser.routeId || ""}
                    onChange={(e) => setNewUser({ ...newUser, routeId: e.target.value })}
                    className="admin-input"
                  >
                    <option value="">None</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.routeNumber || r.id}>
                        {r.routeNumber} – {r.origin || r.source}
                      </option>
                    ))}
                  </select>
                </div>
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
                  {submitting ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default UserManagement
