// =============================================
// OCCUPANCY SERVICE (LIVE BUS PASSENGER TRACKING)
// =============================================
// Authoritative occupancy management stored in Firestore (`buses/{busId}`).
// Real-time synchronization for Drivers, Students, and Admins.
// Concurrency safe using Firestore runTransaction.
// Optional audit logging to `buses/{busId}/occupancy_logs`.
// Backwards-compatible mirror to RTDB.
// =============================================

import { useState, useEffect } from "react"
import {
  doc,
  collection,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  addDoc,
  setDoc,
} from "firebase/firestore"
import { ref, update } from "firebase/database"
import { firestore, db } from "../firebase"

/**
 * Sanitizes occupancy numbers to guarantee:
 * - currentOccupancy is an integer in [0, capacity]
 * - capacity is an integer >= 1
 * - availableSeats = max(0, capacity - currentOccupancy)
 * - percent = percentage occupied [0, 100]
 * - Never returns NaN, null, undefined, or impossible values.
 */
export function sanitizeOccupancy(data, fallbackCapacity = 40) {
  const rawCap = Number(data?.capacity)
  const capacity = Number.isFinite(rawCap) && rawCap > 0 ? Math.round(rawCap) : Math.max(1, Math.round(Number(fallbackCapacity) || 40))

  const rawOcc = Number(data?.currentOccupancy)
  let currentOccupancy = 0
  if (Number.isFinite(rawOcc)) {
    currentOccupancy = Math.max(0, Math.min(capacity, Math.round(rawOcc)))
  }

  const availableSeats = Math.max(0, capacity - currentOccupancy)
  const percent = Math.min(100, Math.max(0, Math.round((currentOccupancy / capacity) * 100)))

  // Visual status label & badge variant
  let statusText = "Available"
  let statusVariant = "success" // green
  if (currentOccupancy >= capacity) {
    statusText = "Full"
    statusVariant = "danger" // red
  } else if (percent >= 75) {
    statusText = "Filling Fast"
    statusVariant = "warning" // amber
  }

  return {
    busId: data?.busId || "",
    busNumber: data?.busNumber || data?.busId || "",
    currentOccupancy,
    capacity,
    availableSeats,
    percent,
    statusText,
    statusVariant,
    isFull: currentOccupancy >= capacity,
    isEmpty: currentOccupancy === 0,
    updatedAt: data?.updatedAt || null,
    driverId: data?.driverId || "",
    lastAction: data?.lastAction || null,
    lastDelta: data?.lastDelta || 0,
  }
}

/**
 * Real-time listener for a single bus's live occupancy from Firestore.
 * Automatically updates when passenger counts change.
 */
export function subscribeToBusOccupancy(busId, callback, fallbackCapacity = 40) {
  if (!busId) {
    callback(sanitizeOccupancy({ capacity: fallbackCapacity, currentOccupancy: 0 }), null)
    return () => {}
  }

  const busDocRef = doc(firestore, "buses", String(busId))

  const unsubscribe = onSnapshot(
    busDocRef,
    (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data()
        callback(sanitizeOccupancy({ busId, ...data }, fallbackCapacity), null)
      } else {
        // Document not yet created in Firestore: provide safe initial fallback
        callback(
          sanitizeOccupancy(
            {
              busId,
              busNumber: String(busId),
              capacity: fallbackCapacity,
              currentOccupancy: 0,
            },
            fallbackCapacity
          ),
          null
        )
      }
    },
    (error) => {
      console.error(`[OccupancyService] Firestore listener error for ${busId}:`, error)
      callback(sanitizeOccupancy({ busId, capacity: fallbackCapacity, currentOccupancy: 0 }), error)
    }
  )

  return unsubscribe
}

/**
 * Real-time listener for all buses in Firestore (used by Admin Dashboard).
 */
export function subscribeToAllBusOccupancies(callback) {
  const busesCol = collection(firestore, "buses")

  const unsubscribe = onSnapshot(
    busesCol,
    (snapshot) => {
      const map = {}
      snapshot.docs.forEach((docSnap) => {
        const data = docSnap.data()
        map[docSnap.id] = sanitizeOccupancy({ busId: docSnap.id, ...data })
      })
      callback(map, null)
    },
    (error) => {
      console.error("[OccupancyService] Firestore subscription error for all buses:", error)
      callback({}, error)
    }
  )

  return unsubscribe
}

/**
 * Atomically updates the passenger occupancy count of a bus using Firestore runTransaction.
 * Validates constraints:
 * - 0 <= nextOccupancy <= capacity
 * - delta != 0 and is an integer
 *
 * @param {string} busId
 * @param {number} delta - Positive for BOARD (+N), negative for LEAVE (-N)
 * @param {object} options - { driverUid, driverName, fallbackCapacity, busNumber, routeId }
 */
export async function updateBusOccupancy(busId, delta, options = {}) {
  if (!busId) {
    throw new Error("Bus ID is required to update passenger occupancy.")
  }

  const cleanDelta = Math.round(Number(delta))
  if (!Number.isFinite(cleanDelta) || cleanDelta === 0) {
    throw new Error("Passenger count must be a non-zero whole number.")
  }

  const busDocRef = doc(firestore, "buses", String(busId))

  // Execute atomic transaction in Firestore to prevent race conditions and over-allocation
  const transactionResult = await runTransaction(firestore, async (transaction) => {
    const docSnap = await transaction.get(busDocRef)

    let currentOccupancy = 0
    let capacity = Math.max(1, Math.round(Number(options.fallbackCapacity) || 40))
    let existingData = {}

    if (docSnap.exists()) {
      existingData = docSnap.data() || {}
      if (Number.isFinite(Number(existingData.capacity)) && Number(existingData.capacity) > 0) {
        capacity = Math.round(Number(existingData.capacity))
      }
      if (Number.isFinite(Number(existingData.currentOccupancy))) {
        currentOccupancy = Math.max(0, Math.round(Number(existingData.currentOccupancy)))
      }
    } else {
      existingData = {
        busId: String(busId),
        busNumber: options.busNumber || String(busId),
        capacity,
        currentOccupancy: 0,
        status: "active",
        routeId: options.routeId || "",
        driverId: options.driverUid || options.driverId || "",
      }
    }

    const nextOccupancy = currentOccupancy + cleanDelta

    // Strict boundary enforcement
    if (nextOccupancy < 0) {
      throw new Error(
        `Cannot remove ${Math.abs(cleanDelta)} passengers. Current occupancy is only ${currentOccupancy}.`
      )
    }

    if (nextOccupancy > capacity) {
      const available = Math.max(0, capacity - currentOccupancy)
      throw new Error(
        `Cannot board ${cleanDelta} passengers. Maximum bus capacity is ${capacity} (${available} seats available).`
      )
    }

    const action = cleanDelta > 0 ? "BOARD" : "LEAVE"

    const updatedPayload = {
      ...existingData,
      busId: String(busId),
      busNumber: existingData.busNumber || options.busNumber || String(busId),
      capacity,
      currentOccupancy: nextOccupancy,
      updatedAt: serverTimestamp(),
      lastAction: action,
      lastDelta: cleanDelta,
    }

    if (options.driverUid) {
      updatedPayload.driverId = options.driverUid
    }
    if (options.routeId && !updatedPayload.routeId) {
      updatedPayload.routeId = options.routeId
    }

    transaction.set(busDocRef, updatedPayload, { merge: true })

    return {
      busId: String(busId),
      currentOccupancy: nextOccupancy,
      previousOccupancy: currentOccupancy,
      capacity,
      availableSeats: capacity - nextOccupancy,
      action,
      delta: cleanDelta,
      updatedAt: Date.now(),
    }
  })

  // Mirror to RTDB asynchronously for backwards compatibility with legacy RTDB bus subscribers
  try {
    await update(ref(db, `buses/${busId}`), {
      currentOccupancy: transactionResult.currentOccupancy,
      updatedAt: Date.now(),
    })
  } catch (rtdbErr) {
    // RTDB mirror is non-blocking to prevent UI disruption
    console.warn("[OccupancyService] RTDB mirror note:", rtdbErr.message)
  }

  // Audit log readiness (Section 10)
  recordOccupancyLog(busId, {
    action: transactionResult.action,
    delta: transactionResult.delta,
    count: Math.abs(transactionResult.delta),
    previousOccupancy: transactionResult.previousOccupancy,
    newOccupancy: transactionResult.currentOccupancy,
    capacity: transactionResult.capacity,
    driverId: options.driverUid || options.driverId || "",
    driverName: options.driverName || "",
  }).catch(() => {})

  return transactionResult
}

/**
 * Audit log recording for occupancy adjustments (Section 10).
 * Appends to `buses/{busId}/occupancy_logs` subcollection.
 */
export async function recordOccupancyLog(busId, logData) {
  try {
    const logsCol = collection(firestore, `buses/${busId}/occupancy_logs`)
    await addDoc(logsCol, {
      ...logData,
      timestamp: serverTimestamp(),
      loggedAt: Date.now(),
    })
  } catch (err) {
    // Non-blocking for live occupancy operations
    console.warn("[OccupancyService] Audit log note:", err.message)
  }
}

/**
 * Initializes or ensures a bus document exists in Firestore (useful during bus creation or first load).
 */
export async function ensureBusDoc(busId, busData = {}) {
  if (!busId) return
  try {
    const busDocRef = doc(firestore, "buses", String(busId))
    const payload = {
      busId: String(busId),
      busNumber: busData.busNumber || String(busId),
      capacity: Math.max(1, Math.round(Number(busData.capacity) || 40)),
      status: busData.status || "active",
      updatedAt: serverTimestamp(),
    }
    if (busData.routeId) payload.routeId = busData.routeId
    if (busData.driverId) payload.driverId = busData.driverId
    if (busData.currentOccupancy !== undefined) {
      payload.currentOccupancy = Math.max(0, Math.round(Number(busData.currentOccupancy) || 0))
    }

    await setDoc(busDocRef, payload, { merge: true })
  } catch (err) {
    console.warn(`[OccupancyService] Note ensuring bus doc for ${busId}:`, err.message)
  }
}

/**
 * Custom React hook for live bus occupancy.
 */
export function useBusOccupancy(busId, fallbackCapacity = 40) {
  const [data, setData] = useState(() => sanitizeOccupancy({ busId, capacity: fallbackCapacity }))
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!busId) {
      setData(sanitizeOccupancy({ capacity: fallbackCapacity }))
      setLoading(false)
      return
    }

    setLoading(true)
    const unsubscribe = subscribeToBusOccupancy(
      busId,
      (occupancyData, err) => {
        if (err) setError(err)
        else setError(null)
        setData(occupancyData)
        setLoading(false)
      },
      fallbackCapacity
    )

    return () => unsubscribe()
  }, [busId, fallbackCapacity])

  return { ...data, loading, error }
}

/**
 * Custom React hook for all bus occupancies (Admin overview).
 */
export function useAllBusOccupancies() {
  const [occupancyMap, setOccupancyMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const unsubscribe = subscribeToAllBusOccupancies((map, err) => {
      if (err) setError(err)
      else setError(null)
      setOccupancyMap(map)
      setLoading(false)
    })
    return () => unsubscribe()
  }, [])

  return { occupancyMap, loading, error }
}
