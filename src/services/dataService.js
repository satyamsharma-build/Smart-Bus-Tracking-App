// =============================================
// FIREBASE DATA SERVICE
// =============================================
// Operational data (routes, buses, drivers, assignments, live locations)
// is read from Firebase Realtime Database. Local Vadodara demo data is
// used only as a fallback if the database node is empty or unreachable.
// =============================================

import { ref, onValue, get } from "firebase/database"
import { db } from "../firebase"
import {
  fallbackRoutes,
  fallbackBuses,
  fallbackDrivers,
  fallbackAssignments,
  vadodaraDemoDataset,
} from "../data/vadodaraDataset"
import { routesRecordToList } from "../utils/routeAdapter"

/**
 * Real-time subscription to routes.
 */
export function subscribeToRoutes(callback) {
  const routesRef = ref(db, "routes")
  const unsubscribe = onValue(
    routesRef,
    (snapshot) => {
      const list = routesRecordToList(snapshot.val())
      callback(list.length ? list : fallbackRoutes, null)
    },
    (error) => {
      console.error("Failed to load routes from Firebase:", error)
      callback(fallbackRoutes, error)
    }
  )
  return unsubscribe
}

/**
 * One-time fetch of routes.
 */
export async function fetchRoutesOnce() {
  try {
    const snapshot = await get(ref(db, "routes"))
    const list = routesRecordToList(snapshot.val())
    return list.length ? list : fallbackRoutes
  } catch (error) {
    console.error("Failed to fetch routes from Firebase:", error)
    return fallbackRoutes
  }
}

/**
 * Real-time subscription to buses.
 */
export function subscribeToBuses(callback) {
  const busesRef = ref(db, "buses")
  return onValue(
    busesRef,
    (snapshot) => {
      const value = snapshot.val()
      const list = value
        ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
        : fallbackBuses
      callback(list.length ? list : fallbackBuses, null)
    },
    (error) => {
      console.error("Failed to load buses from Firebase:", error)
      callback(fallbackBuses, error)
    }
  )
}

/**
 * One-time fetch of buses.
 */
export async function fetchBusesOnce() {
  try {
    const snapshot = await get(ref(db, "buses"))
    const value = snapshot.val()
    const list = value
      ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
      : fallbackBuses
    return list.length ? list : fallbackBuses
  } catch (error) {
    console.error("Failed to fetch buses from Firebase:", error)
    return fallbackBuses
  }
}

/**
 * Real-time subscription to drivers.
 */
export function subscribeToDrivers(callback) {
  const driversRef = ref(db, "drivers")
  return onValue(
    driversRef,
    (snapshot) => {
      const value = snapshot.val()
      const list = value
        ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
        : fallbackDrivers
      callback(list.length ? list : fallbackDrivers, null)
    },
    (error) => {
      console.error("Failed to load drivers from Firebase:", error)
      callback(fallbackDrivers, error)
    }
  )
}

/**
 * One-time fetch of drivers.
 */
export async function fetchDriversOnce() {
  try {
    const snapshot = await get(ref(db, "drivers"))
    const value = snapshot.val()
    const list = value
      ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
      : fallbackDrivers
    return list.length ? list : fallbackDrivers
  } catch (error) {
    console.error("Failed to fetch drivers from Firebase:", error)
    return fallbackDrivers
  }
}

/**
 * Real-time subscription to assignments.
 */
export function subscribeToAssignments(callback) {
  const assignmentsRef = ref(db, "assignments")
  return onValue(
    assignmentsRef,
    (snapshot) => {
      const value = snapshot.val()
      const list = value
        ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
        : fallbackAssignments
      callback(list.length ? list : fallbackAssignments, null)
    },
    (error) => {
      console.error("Failed to load assignments from Firebase:", error)
      callback(fallbackAssignments, error)
    }
  )
}

/**
 * One-time fetch of assignments.
 */
export async function fetchAssignmentsOnce() {
  try {
    const snapshot = await get(ref(db, "assignments"))
    const value = snapshot.val()
    const list = value
      ? (Array.isArray(value) ? value.filter(Boolean) : Object.values(value))
      : fallbackAssignments
    return list.length ? list : fallbackAssignments
  } catch (error) {
    console.error("Failed to fetch assignments from Firebase:", error)
    return fallbackAssignments
  }
}

/**
 * Real-time subscription to a single route's live location (used by MapView / RouteDetail).
 */
export function subscribeToLiveLocation(routeId, callback) {
  const locationRef = ref(db, `live_locations/${routeId}`)
  return onValue(locationRef, (snapshot) => {
    callback(snapshot.val() || null)
  })
}

/**
 * Real-time subscription to a specific bus's live location.
 */
export function subscribeToBusLiveLocation(busId, callback) {
  const busLocationRef = ref(db, `liveLocations/${busId}`)
  return onValue(busLocationRef, (snapshot) => {
    callback(snapshot.val() || null)
  })
}

/**
 * Real-time subscription to all bus live locations.
 */
export function subscribeToAllLiveLocations(callback) {
  const allLocationsRef = ref(db, "liveLocations")
  return onValue(allLocationsRef, (snapshot) => {
    callback(snapshot.val() || {})
  })
}

/**
 * Real-time subscription to all route live locations (`live_locations`).
 */
export function subscribeToAllRouteLiveLocations(callback) {
  const allRouteLocationsRef = ref(db, "live_locations")
  return onValue(allRouteLocationsRef, (snapshot) => {
    callback(snapshot.val() || {})
  })
}

export function getFallbackDatasetCounts() {
  return vadodaraDemoDataset.metadata.counts
}

