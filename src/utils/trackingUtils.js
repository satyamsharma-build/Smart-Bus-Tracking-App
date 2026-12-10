// =============================================
// TRACKING UTILITIES
// =============================================
// Haversine distance, next stop calculation, ETA estimation,
// and live telemetry freshness detection.
// =============================================

/**
 * Calculates distance in kilometers between two GPS coordinates using the Haversine formula.
 */
export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (
    lat1 === undefined ||
    lon1 === undefined ||
    lat2 === undefined ||
    lon2 === undefined
  ) {
    return 0
  }
  const R = 6371 // Earth radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

/**
 * Estimates arrival time in minutes given distance and speed.
 * Default city bus speed is assumed to be 20 km/h if stopped or unprovided.
 */
export function calculateEtaMinutes(distanceKm, speedKmh = 20) {
  const effectiveSpeed = Math.max(speedKmh || 0, 15) // minimum 15 km/h for estimation
  const hours = distanceKm / effectiveSpeed
  return Math.round(hours * 60)
}

/**
 * Format minutes into a user-friendly ETA string.
 */
export function formatEta(minutes) {
  if (minutes <= 0 || minutes < 1) return "< 1 min"
  if (minutes === 1) return "1 min"
  if (minutes >= 60) {
    const hrs = Math.floor(minutes / 60)
    const mins = minutes % 60
    return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`
  }
  return `${minutes} mins`
}

/**
 * Given the bus's current location and ordered route landmarks,
 * identifies the closest stop and the upcoming next stop.
 */
export function findStopProgress(currentLoc, landmarks = []) {
  if (!currentLoc || !landmarks || landmarks.length === 0) {
    return {
      nearestIndex: -1,
      nextStopIndex: -1,
      nextStop: null,
      distanceToNextKm: 0,
      totalRemainingDistanceKm: 0,
    }
  }

  const distances = landmarks.map((lm, index) => ({
    index,
    landmark: lm,
    distanceKm: calculateDistanceKm(currentLoc.lat, currentLoc.lng, lm.lat, lm.lng),
  }))

  // Find the closest landmark
  distances.sort((a, b) => a.distanceKm - b.distanceKm)
  const nearest = distances[0]
  const nearestIndex = nearest.index

  // If bus is within 100 meters of the nearest stop, and there's a following stop,
  // next stop is nearestIndex + 1. Otherwise, nearest is upcoming or current target.
  let nextIndex = nearestIndex
  if (nearest.distanceKm < 0.1 && nearestIndex < landmarks.length - 1) {
    nextIndex = nearestIndex + 1
  }

  const nextStop = landmarks[nextIndex] || null
  const distanceToNextKm = nextStop
    ? calculateDistanceKm(currentLoc.lat, currentLoc.lng, nextStop.lat, nextStop.lng)
    : 0

  // Calculate remaining distance along sequential stops
  let totalRemainingDistanceKm = distanceToNextKm
  for (let i = nextIndex; i < landmarks.length - 1; i++) {
    totalRemainingDistanceKm += calculateDistanceKm(
      landmarks[i].lat,
      landmarks[i].lng,
      landmarks[i + 1].lat,
      landmarks[i + 1].lng
    )
  }

  return {
    nearestIndex,
    nextStopIndex: nextIndex,
    nextStop,
    distanceToNextKm: Number(distanceToNextKm.toFixed(2)),
    totalRemainingDistanceKm: Number(totalRemainingDistanceKm.toFixed(2)),
  }
}

/**
 * Determines whether telemetry is active, idle, or offline based on timestamp and status.
 */
export function getLiveStatus(timestamp, explicitStatus, now = Date.now()) {
  if (!timestamp) {
    return {
      status: "offline",
      label: "Offline",
      badgeClass: "offline",
      relativeTime: "No signal recorded",
      isActive: false,
    }
  }

  if (explicitStatus === "offline") {
    return {
      status: "offline",
      label: "Offline",
      badgeClass: "offline",
      relativeTime: "Driver stopped sharing",
      isActive: false,
    }
  }

  const diffMs = Math.max(0, now - timestamp)
  const diffSec = Math.floor(diffMs / 1000)

  let relativeTime = "Just now"
  if (diffSec < 5) {
    relativeTime = "Just now"
  } else if (diffSec < 60) {
    relativeTime = `${diffSec}s ago`
  } else if (diffSec < 3600) {
    const mins = Math.floor(diffSec / 60)
    relativeTime = `${mins}m ago`
  } else {
    const hrs = Math.floor(diffSec / 3600)
    relativeTime = `${hrs}h ago`
  }

  // < 60s is considered actively transmitting live
  if (diffMs < 60000) {
    return {
      status: "active",
      label: "Live",
      badgeClass: "live",
      relativeTime,
      isActive: true,
    }
  }

  // 60s to 180s is idle / delayed ping
  if (diffMs < 180000) {
    return {
      status: "idle",
      label: "Idle / Signal Delayed",
      badgeClass: "idle",
      relativeTime,
      isActive: false,
    }
  }

  // > 180s is offline
  return {
    status: "offline",
    label: "Offline",
    badgeClass: "offline",
    relativeTime,
    isActive: false,
  }
}
