// =============================================
// ADMIN SERVICE (Phase 2 & Phase 3)
// =============================================
// Direct database CRUD for Users, Buses, Drivers, Routes, Stops, and Assignments.
// User profiles are managed authoritatively in Firestore (`users/{uid}`).
// Buses, Drivers, Routes, and Live Fleet synchronize with RTDB & Firestore.
// =============================================

import { ref, get, set, update, remove } from "firebase/database"
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore"
import { db, firestore } from "../firebase.js"
import { stopsToLandmarks } from "../utils/routeAdapter.js"
import { ROLES, normalizeRole } from "../data/roles.js"

// -------------------------------------------------------------
// USER MANAGEMENT (FIRESTORE)
// -------------------------------------------------------------

/**
 * Safe migration / backfill: check whether existing users in RTDB
 * have corresponding Firestore users/{uid} documents. If not, copy them over safely.
 * Never stores passwords.
 */
export async function migrateExistingUsersToFirestore() {
  try {
    const rtdbUsersSnap = await get(ref(db, "users"))
    if (!rtdbUsersSnap.exists()) return

    const rtdbUsers = rtdbUsersSnap.val() || {}
    const firestoreUsersSnap = await getDocs(collection(firestore, "users"))
    const existingFirestoreUids = new Set(firestoreUsersSnap.docs.map((d) => d.id))

    for (const [uid, uData] of Object.entries(rtdbUsers)) {
      if (!existingFirestoreUids.has(uid) && uData) {
        const role = normalizeRole(uData.role)
        const docPayload = {
          name: uData.name || "User",
          email: uData.email || "",
          phone: uData.phone || "",
          role,
          status: uData.status || "active",
          busId: uData.busId || uData.assignedBusId || null,
          routeId: uData.routeId || uData.assignedRouteId || null,
          createdAt: uData.createdAt ? new Date(uData.createdAt) : serverTimestamp(),
        }
        await setDoc(doc(firestore, "users", uid), docPayload)
      }
    }
  } catch (err) {
    console.warn("Migration check error:", err)
  }
}

/**
 * Subscribe to all users in Firestore.
 */
export function subscribeToUsers(callback) {
  const usersCol = collection(firestore, "users")
  let hasCheckedMigration = false

  return onSnapshot(
    usersCol,
    async (snapshot) => {
      // If Firestore users collection is currently empty, check if existing RTDB users need backfill
      if (snapshot.empty && !hasCheckedMigration) {
        hasCheckedMigration = true
        await migrateExistingUsersToFirestore()
        return // The write to Firestore will re-trigger onSnapshot
      }

      const list = snapshot.docs.map((docSnap) => {
        const data = docSnap.data()
        return {
          uid: docSnap.id,
          id: docSnap.id,
          name: data.name || "",
          email: data.email || "",
          phone: data.phone || "",
          role: normalizeRole(data.role),
          status: data.status || "active",
          busId: data.busId ?? data.assignedBusId ?? null,
          routeId: data.routeId ?? data.assignedRouteId ?? null,
          assignedBusId: data.busId ?? data.assignedBusId ?? "",
          assignedRouteId: data.routeId ?? data.assignedRouteId ?? "",
          createdAt: data.createdAt,
        }
      })
      callback(list, null)
    },
    (error) => {
      console.error("Failed to subscribe to Firestore users:", error)
      callback([], error)
    }
  )
}

/**
 * Fetch users once from Firestore.
 */
export async function fetchUsersOnce() {
  const snapshot = await getDocs(collection(firestore, "users"))
  if (snapshot.empty) return []
  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data()
    return {
      uid: docSnap.id,
      id: docSnap.id,
      name: data.name || "",
      email: data.email || "",
      phone: data.phone || "",
      role: normalizeRole(data.role),
      status: data.status || "active",
      busId: data.busId ?? data.assignedBusId ?? null,
      routeId: data.routeId ?? data.assignedRouteId ?? null,
      assignedBusId: data.busId ?? data.assignedBusId ?? "",
      assignedRouteId: data.routeId ?? data.assignedRouteId ?? "",
      createdAt: data.createdAt,
    }
  })
}

/**
 * Safety check: Ensure we do not accidentally demote or deactivate the last working admin.
 */
export function canSafelyDemoteOrDeactivateAdmin(usersList, targetUid, newRole, newStatus) {
  const targetUser = usersList.find((u) => u.uid === targetUid)
  if (!targetUser) return { safe: true }

  const isCurrentlyActiveAdmin =
    normalizeRole(targetUser.role) === ROLES.ADMIN && targetUser.status === "active"

  if (!isCurrentlyActiveAdmin) return { safe: true }

  const willRemainActiveAdmin =
    normalizeRole(newRole) === ROLES.ADMIN && newStatus !== "inactive"

  if (willRemainActiveAdmin) return { safe: true }

  // Count how many active admins exist
  const activeAdminsCount = usersList.filter(
    (u) => normalizeRole(u.role) === ROLES.ADMIN && u.status === "active"
  ).length

  if (activeAdminsCount <= 1) {
    return {
      safe: false,
      reason:
        "Action blocked: This is the last active Administrator account. To preserve system access, another active Administrator must exist before modifying this account.",
    }
  }

  return { safe: true }
}

/**
 * Update user profile fields in Firestore (admin only).
 */
export async function updateUserByAdmin(uid, updates, usersList = []) {
  if (!uid) throw new Error("User UID is required")

  if (updates.role !== undefined || updates.status !== undefined) {
    const safety = canSafelyDemoteOrDeactivateAdmin(
      usersList,
      uid,
      updates.role ?? "admin",
      updates.status ?? "active"
    )
    if (!safety.safe) {
      throw new Error(safety.reason)
    }
  }

  const payload = { ...updates }
  if (payload.role) {
    payload.role = normalizeRole(payload.role)
  }

  // Handle busId / routeId conforming to schema
  if ("busId" in payload) {
    payload.busId = payload.busId ? String(payload.busId) : null
  }
  if ("routeId" in payload) {
    payload.routeId = payload.routeId ? String(payload.routeId) : null
  }
  if ("assignedBusId" in payload && !("busId" in payload)) {
    payload.busId = payload.assignedBusId ? String(payload.assignedBusId) : null
  }
  if ("assignedRouteId" in payload && !("routeId" in payload)) {
    payload.routeId = payload.assignedRouteId ? String(payload.assignedRouteId) : null
  }

  // Authoritative write to Firestore
  const userDocRef = doc(firestore, "users", uid)
  await updateDoc(userDocRef, payload)

  // Mirror to RTDB
  try {
    const rtdbPayload = { ...payload }
    if (rtdbPayload.busId !== undefined) rtdbPayload.assignedBusId = rtdbPayload.busId || ""
    if (rtdbPayload.routeId !== undefined) rtdbPayload.assignedRouteId = rtdbPayload.routeId || ""
    await update(ref(db, `users/${uid}`), rtdbPayload)
  } catch (err) {
    console.warn("Could not mirror user update to RTDB:", err)
  }

  return true
}

/**
 * Create a new user profile record in Firestore directly.
 */
export async function createUserByAdmin({ uid, name, email, role, phone, status, busId, routeId }) {
  if (!email || !name) {
    throw new Error("Name and email are required.")
  }

  const targetUid = uid?.trim() || `usr-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`
  const profile = {
    name: name.trim(),
    email: email.trim().toLowerCase(),
    phone: phone?.trim() || "",
    role: normalizeRole(role || "user"),
    status: status || "active",
    busId: busId || null,
    routeId: routeId || null,
    createdAt: serverTimestamp(),
  }

  // Authoritative write to Firestore
  await setDoc(doc(firestore, "users", targetUid), profile)

  // Mirror to RTDB
  try {
    await set(ref(db, `users/${targetUid}`), {
      ...profile,
      assignedBusId: busId || "",
      assignedRouteId: routeId || "",
      createdAt: Date.now(),
    })
  } catch (err) {
    console.warn("Could not mirror created user to RTDB:", err)
  }

  return { uid: targetUid, ...profile }
}

// -------------------------------------------------------------
// BUS MANAGEMENT
// -------------------------------------------------------------

export async function createBus({ id, busNumber, registrationNumber, capacity, status, routeId = "", driverId = "" }) {
  const cleanId = (id || `bus-${busNumber?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || Date.now()}`).trim()
  if (!cleanId) throw new Error("Bus ID is required.")
  if (!busNumber?.trim()) throw new Error("Bus registration / number is required.")

  // Check if bus ID already exists
  const existing = await get(ref(db, `buses/${cleanId}`))
  if (existing.exists()) {
    throw new Error(`A bus with ID '${cleanId}' already exists. Please use a unique ID.`)
  }

  const busData = {
    id: cleanId,
    busNumber: busNumber.trim(),
    registrationNumber: (registrationNumber || busNumber).trim().replace(/\s+/g, ""),
    capacity: Number(capacity) || 40,
    status: status || "active",
    routeId: routeId || "",
    driverId: driverId || "",
    updatedAt: Date.now(),
  }

  await set(ref(db, `buses/${cleanId}`), busData)

  // Mirror authoritative bus document to Firestore
  try {
    await setDoc(doc(firestore, "buses", cleanId), {
      busId: cleanId,
      busNumber: busData.busNumber,
      registrationNumber: busData.registrationNumber,
      capacity: busData.capacity,
      currentOccupancy: 0,
      status: busData.status,
      routeId: busData.routeId,
      driverId: busData.driverId,
      updatedAt: serverTimestamp(),
    }, { merge: true })
  } catch (err) {
    console.warn("Could not mirror created bus to Firestore:", err)
  }

  return busData
}

export async function updateBus(busId, updates) {
  if (!busId) throw new Error("Bus ID is required.")
  const payload = {
    ...updates,
    updatedAt: Date.now(),
  }
  if (payload.capacity !== undefined) {
    payload.capacity = Number(payload.capacity) || 40
  }
  await update(ref(db, `buses/${busId}`), payload)

  // Mirror updates to Firestore
  try {
    const firestorePayload = { ...payload, updatedAt: serverTimestamp() }
    if (firestorePayload.capacity !== undefined) {
      firestorePayload.capacity = Number(firestorePayload.capacity) || 40
    }
    await setDoc(doc(firestore, "buses", busId), firestorePayload, { merge: true })
  } catch (err) {
    console.warn("Could not mirror updated bus to Firestore:", err)
  }

  return true
}

export async function deactivateBus(busId) {
  return await updateBus(busId, { status: "inactive" })
}

export async function deleteBus(busId) {
  if (!busId) throw new Error("Bus ID is required.")
  await remove(ref(db, `buses/${busId}`))
  try {
    await deleteDoc(doc(firestore, "buses", busId))
  } catch (err) {
    console.warn("Could not delete bus from Firestore:", err)
  }
  return true
}

// -------------------------------------------------------------
// DRIVER MANAGEMENT
// -------------------------------------------------------------

export async function createDriver({ id, name, email, phone, status, userId = "", busId = "", routeId = "" }) {
  const cleanId = (id || `driver-${Date.now().toString().slice(-4)}`).trim()
  if (!cleanId) throw new Error("Driver ID is required.")
  if (!name?.trim()) throw new Error("Driver name is required.")

  const existing = await get(ref(db, `drivers/${cleanId}`))
  if (existing.exists()) {
    throw new Error(`A driver with ID '${cleanId}' already exists.`)
  }

  const driverData = {
    id: cleanId,
    name: name.trim(),
    email: (email || "").trim().toLowerCase(),
    phone: (phone || "").trim(),
    status: status || "active",
    userId: userId || "",
    assignedBusId: busId || "",
    assignedRouteId: routeId || "",
    updatedAt: Date.now(),
  }

  await set(ref(db, `drivers/${cleanId}`), driverData)

  // If linked to an existing user account, ensure user role is updated to driver
  if (userId) {
    try {
      await update(ref(db, `users/${userId}`), {
        role: ROLES.DRIVER,
        assignedBusId: busId || "",
        assignedRouteId: routeId || "",
      })
    } catch (err) {
      console.warn("Could not sync linked user account role:", err)
    }
  }

  return driverData
}

export async function updateDriver(driverId, updates) {
  if (!driverId) throw new Error("Driver ID is required.")
  const payload = {
    ...updates,
    updatedAt: Date.now(),
  }
  await update(ref(db, `drivers/${driverId}`), payload)

  // If updates include assignedBusId / assignedRouteId and driver has linked userId, sync
  if (updates.userId) {
    try {
      await update(ref(db, `users/${updates.userId}`), {
        role: ROLES.DRIVER,
        assignedBusId: updates.assignedBusId ?? "",
        assignedRouteId: updates.assignedRouteId ?? "",
      })
    } catch (err) {
      console.warn("Could not sync linked user:", err)
    }
  }
  return true
}

export async function deactivateDriver(driverId) {
  return await updateDriver(driverId, { status: "inactive" })
}

export async function deleteDriver(driverId) {
  if (!driverId) throw new Error("Driver ID is required.")
  await remove(ref(db, `drivers/${driverId}`))
  return true
}

// -------------------------------------------------------------
// ROUTE & STOPS MANAGEMENT
// -------------------------------------------------------------

export async function createRoute({
  id,
  routeNumber,
  routeName,
  origin,
  destination = "KPGU University Campus",
  via = "",
  status = "active",
  stops = [],
}) {
  const cleanId = (id || `route-${routeNumber?.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || Date.now()}`).trim()
  if (!cleanId) throw new Error("Route ID is required.")
  if (!routeNumber?.trim()) throw new Error("Route number / code is required.")
  if (!origin?.trim()) throw new Error("Origin is required.")

  const existing = await get(ref(db, `routes/${cleanId}`))
  if (existing.exists()) {
    throw new Error(`A route with ID '${cleanId}' already exists.`)
  }

  const finalDest = destination?.trim() || "KPGU University Campus"
  const formattedStops = {}

  if (Array.isArray(stops) && stops.length > 0) {
    stops.forEach((s, idx) => {
      const stopId = s.id || `stop-${idx + 1}`
      formattedStops[stopId] = {
        id: stopId,
        name: s.name || `Stop ${idx + 1}`,
        lat: Number(s.lat) || 22.3,
        lng: Number(s.lng) || 73.18,
        order: idx,
      }
    })
  } else {
    // Default origin and destination stops
    formattedStops["stop-1"] = {
      id: "stop-1",
      name: origin.trim(),
      lat: 22.312,
      lng: 73.181,
      order: 0,
    }
    formattedStops["stop-2"] = {
      id: "stop-2",
      name: finalDest,
      lat: 22.183,
      lng: 73.193,
      order: 1,
    }
  }

  const landmarks = stopsToLandmarks(formattedStops)
  const fullRouteName = routeName?.trim() || `${origin.trim()} – ${finalDest}`

  const routeData = {
    id: cleanId,
    routeNumber: routeNumber.trim(),
    routeName: fullRouteName,
    name: `${routeNumber.trim()} ${fullRouteName}`,
    origin: origin.trim(),
    source: origin.trim(),
    destination: finalDest,
    via: via?.trim() || "",
    status: status || "active",
    stops: formattedStops,
    landmarks,
    totalStops: Object.keys(formattedStops).length,
    driver: "",
    driverId: "",
    busId: "",
    assignedBusId: "",
    updatedAt: Date.now(),
  }

  await set(ref(db, `routes/${cleanId}`), routeData)
  return routeData
}

export async function updateRoute(routeId, updates) {
  if (!routeId) throw new Error("Route ID is required.")
  const payload = { ...updates, updatedAt: Date.now() }

  // If stops were updated, regenerate landmarks and totalStops
  if (updates.stops) {
    const stopsList = Array.isArray(updates.stops)
      ? updates.stops
      : Object.values(updates.stops)
    const landmarks = stopsToLandmarks(stopsList)
    payload.landmarks = landmarks
    payload.totalStops = stopsList.length

    // Ensure stops are keyed by ID in Firebase object format
    if (Array.isArray(updates.stops)) {
      const stopsObj = {}
      updates.stops.forEach((s, idx) => {
        const sid = s.id || `stop-${idx + 1}`
        stopsObj[sid] = {
          ...s,
          id: sid,
          order: s.order !== undefined ? s.order : idx,
        }
      })
      payload.stops = stopsObj
    }
  }

  if (updates.routeName && updates.routeNumber) {
    payload.name = `${updates.routeNumber.trim()} ${updates.routeName.trim()}`
  }

  await update(ref(db, `routes/${routeId}`), payload)
  return true
}

export async function deactivateRoute(routeId) {
  return await updateRoute(routeId, { status: "inactive" })
}

export async function deleteRoute(routeId) {
  if (!routeId) throw new Error("Route ID is required.")
  await remove(ref(db, `routes/${routeId}`))
  return true
}

/**
 * Add a stop to a route preserving sequence order.
 */
export async function addRouteStop(routeId, { name, lat, lng }) {
  if (!routeId) throw new Error("Route ID is required.")
  if (!name?.trim()) throw new Error("Stop name is required.")

  const snapshot = await get(ref(db, `routes/${routeId}`))
  if (!snapshot.exists()) throw new Error("Route not found.")

  const route = snapshot.val()
  const currentStops = route.stops
    ? Array.isArray(route.stops)
      ? [...route.stops]
      : Object.values(route.stops)
    : []

  // Sort by existing order
  currentStops.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const newOrder = currentStops.length
  const newStopId = `stop-${Date.now().toString().slice(-4)}-${newOrder + 1}`
  const newStop = {
    id: newStopId,
    name: name.trim(),
    lat: Number(lat) || 22.3,
    lng: Number(lng) || 73.18,
    order: newOrder,
  }

  currentStops.push(newStop)
  return await updateRoute(routeId, { stops: currentStops })
}

/**
 * Update an existing stop in a route.
 */
export async function updateRouteStop(routeId, stopId, stopUpdates) {
  if (!routeId || !stopId) throw new Error("Route ID and Stop ID are required.")

  const snapshot = await get(ref(db, `routes/${routeId}`))
  if (!snapshot.exists()) throw new Error("Route not found.")

  const route = snapshot.val()
  const stopsList = route.stops
    ? Array.isArray(route.stops)
      ? [...route.stops]
      : Object.values(route.stops)
    : []

  const updatedStops = stopsList.map((s) => {
    if (s.id === stopId) {
      return {
        ...s,
        ...stopUpdates,
        lat: stopUpdates.lat !== undefined ? Number(stopUpdates.lat) : s.lat,
        lng: stopUpdates.lng !== undefined ? Number(stopUpdates.lng) : s.lng,
      }
    }
    return s
  })

  return await updateRoute(routeId, { stops: updatedStops })
}

/**
 * Delete a stop from a route and re-index sequence order.
 */
export async function deleteRouteStop(routeId, stopId) {
  if (!routeId || !stopId) throw new Error("Route ID and Stop ID are required.")

  const snapshot = await get(ref(db, `routes/${routeId}`))
  if (!snapshot.exists()) throw new Error("Route not found.")

  const route = snapshot.val()
  const stopsList = route.stops
    ? Array.isArray(route.stops)
      ? [...route.stops]
      : Object.values(route.stops)
    : []

  if (stopsList.length <= 2) {
    throw new Error("A route must have at least 2 stops (origin and destination).")
  }

  // Filter out the deleted stop
  const remaining = stopsList
    .filter((s) => s.id !== stopId)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((s, idx) => ({ ...s, order: idx }))

  return await updateRoute(routeId, { stops: remaining })
}

// -------------------------------------------------------------
// ASSIGNMENT MANAGEMENT
// -------------------------------------------------------------

/**
 * Validate an assignment before creating/updating it.
 * Ensures:
 *  - Bus exists and is active
 *  - Driver exists and is active
 *  - Route exists and is active
 *  - Driver is not currently assigned to another active assignment
 *  - Bus is not currently assigned to another active assignment
 */
export function validateAssignment({
  busId,
  driverId,
  routeId,
  buses = [],
  drivers = [],
  routes = [],
  assignments = [],
  excludeAssignmentId = null,
}) {
  // 1. Bus check
  const bus = buses.find((b) => b.id === busId)
  if (!bus) {
    return { valid: false, error: `Selected Bus (${busId}) does not exist.` }
  }
  if (bus.status === "inactive" || bus.status === "maintenance") {
    return { valid: false, error: `Bus '${bus.busNumber || busId}' is currently ${bus.status} and cannot be assigned.` }
  }

  // 2. Driver check
  const driver = drivers.find((d) => d.id === driverId)
  if (!driver) {
    return { valid: false, error: `Selected Driver (${driverId}) does not exist.` }
  }
  if (driver.status === "inactive") {
    return { valid: false, error: `Driver '${driver.name}' is inactive and cannot be assigned.` }
  }

  // 3. Route check
  const route = routes.find((r) => r.id === routeId)
  if (!route) {
    return { valid: false, error: `Selected Route (${routeId}) does not exist.` }
  }
  if (route.status === "inactive") {
    return { valid: false, error: `Route '${route.name || routeId}' is inactive and cannot be assigned.` }
  }

  // 4. Conflict check: Driver conflict
  const driverConflict = assignments.find(
    (a) =>
      a.id !== excludeAssignmentId &&
      a.status === "active" &&
      a.driverId === driverId
  )
  if (driverConflict) {
    return {
      valid: false,
      error: `Driver '${driver.name}' is already actively assigned to Bus '${driverConflict.busId}'. A driver cannot be assigned to multiple active buses simultaneously.`,
    }
  }

  // 5. Conflict check: Bus conflict
  const busConflict = assignments.find(
    (a) =>
      a.id !== excludeAssignmentId &&
      a.status === "active" &&
      a.busId === busId
  )
  if (busConflict) {
    return {
      valid: false,
      error: `Bus '${bus.busNumber || busId}' is already actively assigned to Driver '${busConflict.driverId}'. A bus cannot have multiple active assignments simultaneously.`,
    }
  }

  return { valid: true, bus, driver, route }
}

/**
 * Create a new assignment and synchronize Bus, Driver, Route, and User records in RTDB.
 */
export async function createAssignment({
  id,
  busId,
  driverId,
  routeId,
  buses = [],
  drivers = [],
  routes = [],
  assignments = [],
}) {
  const validation = validateAssignment({
    busId,
    driverId,
    routeId,
    buses,
    drivers,
    routes,
    assignments,
  })

  if (!validation.valid) {
    throw new Error(validation.error)
  }

  const { bus, driver, route } = validation
  const assignmentId = (id || `assign-${Date.now().toString().slice(-6)}`).trim()

  const assignmentRecord = {
    id: assignmentId,
    busId,
    driverId,
    routeId,
    status: "active",
    busNumber: bus.busNumber || busId,
    driverName: driver.name || driverId,
    routeName: route.routeName || route.name || routeId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  }

  // 1. Save assignment
  await set(ref(db, `assignments/${assignmentId}`), assignmentRecord)

  // 2. Synchronize Bus record
  await update(ref(db, `buses/${busId}`), {
    driverId,
    routeId,
    status: "active",
    updatedAt: Date.now(),
  })

  // 3. Synchronize Driver record
  await update(ref(db, `drivers/${driverId}`), {
    assignedBusId: busId,
    assignedRouteId: routeId,
    status: "active",
    updatedAt: Date.now(),
  })

  // 4. Synchronize Route record
  await update(ref(db, `routes/${routeId}`), {
    busId: bus.busNumber || busId,
    assignedBusId: busId,
    driverId,
    driver: driver.name || "",
    updatedAt: Date.now(),
  })

  // 5. If driver has linked userId, synchronize User record (RTDB and Firestore)
  if (driver.userId) {
    try {
      await update(ref(db, `users/${driver.userId}`), {
        assignedBusId: busId,
        assignedRouteId: routeId,
      })
      await updateDoc(doc(firestore, "users", driver.userId), {
        busId,
        routeId,
      })
    } catch (err) {
      console.warn("Could not sync user assigned identifiers:", err)
    }
  }

  return assignmentRecord
}

/**
 * Deactivate an assignment and clear the active linkages.
 */
export async function deactivateAssignment(assignmentId, { busId, driverId, routeId, drivers = [] } = {}) {
  if (!assignmentId) throw new Error("Assignment ID is required.")

  // 1. Mark assignment inactive
  await update(ref(db, `assignments/${assignmentId}`), {
    status: "inactive",
    updatedAt: Date.now(),
  })

  // 2. Clear linkages on Bus
  if (busId) {
    try {
      await update(ref(db, `buses/${busId}`), {
        driverId: "",
        routeId: "",
        updatedAt: Date.now(),
      })
    } catch (err) {
      console.warn("Could not clear bus link:", err)
    }
  }

  // 3. Clear linkages on Driver
  if (driverId) {
    try {
      await update(ref(db, `drivers/${driverId}`), {
        assignedBusId: "",
        assignedRouteId: "",
        updatedAt: Date.now(),
      })
    } catch (err) {
      console.warn("Could not clear driver link:", err)
    }

    const matchedDriver = drivers.find((d) => d.id === driverId)
    if (matchedDriver?.userId) {
      try {
        await update(ref(db, `users/${matchedDriver.userId}`), {
          assignedBusId: "",
          assignedRouteId: "",
        })
        await updateDoc(doc(firestore, "users", matchedDriver.userId), {
          busId: null,
          routeId: null,
        })
      } catch (err) {
        console.warn("Could not clear user link:", err)
      }
    }
  }

  // 4. Clear linkages on Route
  if (routeId) {
    try {
      await update(ref(db, `routes/${routeId}`), {
        busId: "",
        assignedBusId: "",
        driverId: "",
        driver: "",
        updatedAt: Date.now(),
      })
    } catch (err) {
      console.warn("Could not clear route link:", err)
    }
  }

  return true
}

/**
 * Delete assignment record completely.
 */
export async function deleteAssignment(assignmentId, details) {
  await deactivateAssignment(assignmentId, details)
  await remove(ref(db, `assignments/${assignmentId}`))
  return true
}
