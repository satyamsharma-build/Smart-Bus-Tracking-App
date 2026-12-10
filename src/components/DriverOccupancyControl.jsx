// =============================================
// DRIVER OCCUPANCY CONTROL COMPONENT
// =============================================
// Displays current live passenger occupancy for driver's assigned bus.
// Provides touch-friendly Board and Leave actions with a mobile-optimized modal.
// Strict bounds checking: 0 <= currentOccupancy <= capacity.
// Concurrency safe Firestore atomic transaction updates.
// =============================================

import { useState } from "react"
import { useBusOccupancy, updateBusOccupancy } from "../services/occupancyService"

function PassengerModal({
  isOpen,
  action, // "BOARD" | "LEAVE"
  currentOccupancy,
  capacity,
  availableSeats,
  onConfirm,
  onClose,
  submitting,
}) {
  const isBoarding = action === "BOARD"
  const maxAllowed = isBoarding ? availableSeats : currentOccupancy
  const [count, setCount] = useState(1)
  const [validationError, setValidationError] = useState("")

  if (!isOpen) return null

  const handleDecrement = () => {
    setValidationError("")
    setCount((prev) => Math.max(1, prev - 1))
  }

  const handleIncrement = () => {
    setValidationError("")
    setCount((prev) => Math.min(maxAllowed, prev + 1))
  }

  const handleInputChange = (e) => {
    setValidationError("")
    const val = parseInt(e.target.value, 10)
    if (isNaN(val)) {
      setCount(1)
      return
    }
    if (val < 1) {
      setCount(1)
      return
    }
    if (val > maxAllowed) {
      setCount(maxAllowed)
      setValidationError(`Maximum selectable count is ${maxAllowed}.`)
      return
    }
    setCount(val)
  }

  const handlePreset = (add) => {
    setValidationError("")
    if (add === "max") {
      setCount(Math.max(1, maxAllowed))
    } else {
      setCount((prev) => Math.min(maxAllowed, Math.max(1, prev + add)))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (count < 1) {
      setValidationError("Please enter at least 1 passenger.")
      return
    }
    if (count > maxAllowed) {
      setValidationError(
        isBoarding
          ? `Cannot board ${count}. Only ${availableSeats} seats available.`
          : `Cannot remove ${count}. Only ${currentOccupancy} passengers on board.`
      )
      return
    }
    onConfirm(count)
  }

  const projectedOccupancy = isBoarding
    ? currentOccupancy + count
    : Math.max(0, currentOccupancy - count)
  const projectedAvailable = Math.max(0, capacity - projectedOccupancy)

  return (
    <div className="occupancy-modal-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="occupancy-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="occupancy-modal-header">
          <div className="occupancy-modal-title-group">
            <span className={`occupancy-modal-icon ${isBoarding ? "board" : "leave"}`}>
              {isBoarding ? "👥 ➕" : "👥 ➖"}
            </span>
            <div>
              <h3 className="occupancy-modal-title">
                {isBoarding ? "Passenger Boarding" : "Passenger Exit"}
              </h3>
              <p className="occupancy-modal-subtitle">
                {isBoarding
                  ? "How many passengers boarded?"
                  : "How many passengers left the bus?"}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="occupancy-modal-close-btn"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={submitting}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {/* Stepper Control */}
          <div className="occupancy-stepper-container">
            <div className="occupancy-stepper">
              <button
                type="button"
                className="occupancy-stepper-btn minus"
                onClick={handleDecrement}
                disabled={count <= 1 || submitting}
                aria-label="Decrease passenger count"
              >
                −
              </button>

              <div className="occupancy-stepper-display">
                <input
                  type="number"
                  min="1"
                  max={maxAllowed}
                  value={count}
                  onChange={handleInputChange}
                  disabled={submitting}
                  className="occupancy-stepper-input"
                  aria-label="Passenger count"
                />
                <span className="occupancy-stepper-label">
                  {count === 1 ? "passenger" : "passengers"}
                </span>
              </div>

              <button
                type="button"
                className="occupancy-stepper-btn plus"
                onClick={handleIncrement}
                disabled={count >= maxAllowed || submitting}
                aria-label="Increase passenger count"
              >
                +
              </button>
            </div>

            {/* Quick Preset Buttons for Easy Driver Tap */}
            <div className="occupancy-quick-presets">
              <button
                type="button"
                className="preset-chip"
                onClick={() => setCount(1)}
                disabled={submitting}
              >
                1
              </button>
              {maxAllowed >= 2 && (
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => handlePreset(2)}
                  disabled={submitting || count + 2 > maxAllowed}
                >
                  +2
                </button>
              )}
              {maxAllowed >= 5 && (
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => handlePreset(5)}
                  disabled={submitting || count + 5 > maxAllowed}
                >
                  +5
                </button>
              )}
              {maxAllowed > 1 && (
                <button
                  type="button"
                  className="preset-chip max"
                  onClick={() => handlePreset("max")}
                  disabled={submitting}
                >
                  Max ({maxAllowed})
                </button>
              )}
            </div>
          </div>

          {/* Projection Preview */}
          <div className="occupancy-projection-box">
            <div className="projection-row">
              <span className="projection-label">Projected Occupancy:</span>
              <span className="projection-value">
                <strong>{projectedOccupancy}</strong> / {capacity}
              </span>
            </div>
            <div className="projection-row">
              <span className="projection-label">Seats Remaining:</span>
              <span
                className={`projection-value ${
                  projectedAvailable === 0 ? "highlight-danger" : "highlight-success"
                }`}
              >
                {projectedAvailable} available
              </span>
            </div>
          </div>

          {validationError && (
            <div className="occupancy-modal-error">{validationError}</div>
          )}

          {/* Actions */}
          <div className="occupancy-modal-actions">
            <button
              type="button"
              className="occupancy-btn-cancel"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={`occupancy-btn-confirm ${isBoarding ? "board" : "leave"}`}
              disabled={submitting || maxAllowed <= 0}
            >
              {submitting ? (
                <span className="btn-loading-text">Updating...</span>
              ) : isBoarding ? (
                `Confirm Boarding (+${count})`
              ) : (
                `Confirm Exit (-${count})`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DriverOccupancyControl({
  busId,
  busNumber,
  fallbackCapacity = 40,
  userProfile,
  currentUser,
  isAdmin = false,
}) {
  const [modalAction, setModalAction] = useState(null) // null | "BOARD" | "LEAVE"
  const [submitting, setSubmitting] = useState(false)
  const [actionFeedback, setActionFeedback] = useState(null)

  // Real-time Firestore occupancy subscription
  const occupancyData = useBusOccupancy(busId, fallbackCapacity)
  const { currentOccupancy, capacity, availableSeats, percent, statusVariant } = occupancyData

  // Driver Assignment Authorization Check (Section 8 & 9)
  const assignedBusId = userProfile?.assignedBusId || userProfile?.busId || ""
  const isDriverAssigned = !assignedBusId || assignedBusId === busId
  const isAuthorized = isAdmin || isDriverAssigned

  const showFeedback = (type, text) => {
    setActionFeedback({ type, text })
    setTimeout(() => {
      setActionFeedback((prev) => (prev?.text === text ? null : prev))
    }, 4500)
  }

  const handleOpenModal = (action) => {
    setActionFeedback(null)
    if (!busId) {
      showFeedback("error", "No bus assigned to manage occupancy.")
      return
    }
    if (!isAuthorized) {
      showFeedback(
        "error",
        `Access restricted: You are assigned to bus '${assignedBusId}', not '${busId}'.`
      )
      return
    }
    if (action === "BOARD" && currentOccupancy >= capacity) {
      showFeedback("warning", "Bus is at maximum capacity (0 seats available).")
      return
    }
    if (action === "LEAVE" && currentOccupancy <= 0) {
      showFeedback("warning", "Bus is empty (0 passengers on board).")
      return
    }
    setModalAction(action)
  }

  const handleConfirmAction = async (passengerDeltaCount) => {
    if (!modalAction) return
    const delta = modalAction === "BOARD" ? passengerDeltaCount : -passengerDeltaCount

    setSubmitting(true)
    setActionFeedback(null)

    try {
      const res = await updateBusOccupancy(busId, delta, {
        driverUid: currentUser?.uid || "",
        driverName: userProfile?.name || "Driver",
        fallbackCapacity: capacity,
        busNumber: busNumber || busId,
      })

      setModalAction(null)
      const actionText = delta > 0 ? "boarded" : "left"
      showFeedback(
        "success",
        `Updated: ${Math.abs(delta)} passengers ${actionText}. Live Occupancy: ${
          res.currentOccupancy
        } / ${res.capacity}`
      )
    } catch (err) {
      console.error("[DriverOccupancy] Update error:", err)
      showFeedback("error", err.message || "Failed to update passenger count. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const isFull = currentOccupancy >= capacity
  const isEmpty = currentOccupancy <= 0

  return (
    <div className="driver-occupancy-section">
      <div className="driver-occupancy-card">
        {/* Top Header */}
        <div className="occupancy-card-header">
          <div className="occupancy-header-left">
            <div className="occupancy-bus-avatar">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
                <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z" />
              </svg>
            </div>
            <div>
              <span className="occupancy-section-eyebrow">LIVE PASSENGER COUNT</span>
              <h3 className="occupancy-section-title">
                {busNumber || busId || "Assigned Bus"}
              </h3>
            </div>
          </div>

          <div className="occupancy-status-pill-wrap">
            <span className={`occupancy-status-pill ${statusVariant}`}>
              <span className={`occupancy-dot ${statusVariant}`}></span>
              {isFull ? "Full" : percent >= 75 ? "Filling Fast" : "Available"}
            </span>
          </div>
        </div>

        {/* Unauthorized Warning Notice if driver attempts to view an unassigned bus */}
        {!isAuthorized && (
          <div className="occupancy-unauthorized-banner">
            ⚠️ You are assigned to bus <strong>{assignedBusId || "None"}</strong>. You cannot update passenger count for this bus.
          </div>
        )}

        {/* Live Counters */}
        <div className="occupancy-metrics-grid">
          <div className="occupancy-metric-tile main">
            <span className="occupancy-metric-label">Current Occupancy</span>
            <div className="occupancy-counter-large">
              <span className="counter-val current">{currentOccupancy}</span>
              <span className="counter-slash">/</span>
              <span className="counter-val capacity">{capacity}</span>
            </div>
          </div>

          <div className="occupancy-metric-tile secondary">
            <span className="occupancy-metric-label">Available Seats</span>
            <div className="occupancy-avail-large">
              <span className={`counter-val ${availableSeats === 0 ? "zero" : "avail"}`}>
                {availableSeats}
              </span>
            </div>
          </div>
        </div>

        {/* Visual Progress Bar */}
        <div className="occupancy-bar-container">
          <div className="occupancy-bar-track">
            <div
              className={`occupancy-bar-fill ${statusVariant}`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="occupancy-bar-labels">
            <span>0</span>
            <span className="occupancy-percent-label">{percent}% Full</span>
            <span>{capacity}</span>
          </div>
        </div>

        {/* Feedback Alert */}
        {actionFeedback && (
          <div className={`occupancy-feedback-alert ${actionFeedback.type}`}>
            {actionFeedback.type === "success" && "✓ "}
            {actionFeedback.type === "error" && "⚠️ "}
            {actionFeedback.type === "warning" && "ℹ️ "}
            {actionFeedback.text}
          </div>
        )}

        {/* Large Touch-Friendly Buttons */}
        <div className="occupancy-driver-actions">
          <button
            type="button"
            className="occupancy-action-btn board"
            onClick={() => handleOpenModal("BOARD")}
            disabled={isFull || submitting || !isAuthorized}
            id="driver-board-passenger-btn"
          >
            <span className="action-icon">+</span>
            <span className="action-text">BOARD</span>
          </button>

          <button
            type="button"
            className="occupancy-action-btn leave"
            onClick={() => handleOpenModal("LEAVE")}
            disabled={isEmpty || submitting || !isAuthorized}
            id="driver-leave-passenger-btn"
          >
            <span className="action-icon">−</span>
            <span className="action-text">LEAVE</span>
          </button>
        </div>

        {/* Helper Hint */}
        <div className="occupancy-footer-hint">
          {isEmpty
            ? "Bus is empty. 'Leave' is disabled until passengers board."
            : isFull
            ? "Bus is fully occupied. 'Board' is disabled until passengers exit."
            : `Tap Board or Leave to update passenger count in real time.`}
        </div>
      </div>

      {/* Confirmation Modal */}
      <PassengerModal
        isOpen={Boolean(modalAction)}
        action={modalAction}
        currentOccupancy={currentOccupancy}
        capacity={capacity}
        availableSeats={availableSeats}
        onConfirm={handleConfirmAction}
        onClose={() => !submitting && setModalAction(null)}
        submitting={submitting}
      />
    </div>
  )
}

export default DriverOccupancyControl
