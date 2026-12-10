// =============================================
// DRIVER DASHBOARD
// =============================================
// Driver selects a route, then clicks "Start Sharing Location".
// Every 5 seconds, live GPS coordinates are sent to Firebase.
// Driver clicks "Stop Sharing Location" to stop.
// =============================================

import { useState, useRef, useEffect, useMemo } from "react"
import { ref, set } from "firebase/database"
import { db } from "../firebase"
import { useAuth } from "../hooks/useAuth"
import { useRoutes, useBuses } from "../hooks/useAppData"
import { ROLES, normalizeRole } from "../data/roles"
import DriverOccupancyControl from "./DriverOccupancyControl"

function DriverDashboard() {
    const { profile, role, user, isAdmin } = useAuth()
    const { routes: allRoutes } = useRoutes()
    const { buses } = useBuses()
    const routes = useMemo(() => {
        const assignedId = profile?.assignedRouteId
        if (normalizeRole(role) === ROLES.DRIVER && assignedId) {
            const assigned = allRoutes.filter((r) => r.id === assignedId)
            if (assigned.length) return assigned
        }
        return allRoutes
    }, [allRoutes, profile, role])

    const [selectedRouteId, setSelectedRouteId] = useState(null)
    const [isSharing, setIsSharing] = useState(false)
    const [statusMsg, setStatusMsg] = useState("")
    
    const intervalRef = useRef(null)

    const selectedRoute = useMemo(() => {
        if (selectedRouteId) {
            const found = routes.find((r) => r.id === selectedRouteId)
            if (found) return found
        }
        const assigned = routes.find((r) => r.id === profile?.assignedRouteId)
        return assigned || routes[0] || null
    }, [routes, selectedRouteId, profile?.assignedRouteId])

    const assignedBusId = useMemo(() => {
        return profile?.assignedBusId || profile?.busId || selectedRoute?.assignedBusId || selectedRoute?.busId || "bus-01"
    }, [profile, selectedRoute])

    const assignedBus = useMemo(() => {
        return buses.find((b) => b.id === assignedBusId || b.busNumber === assignedBusId) || null
    }, [buses, assignedBusId])
    
    // Hold latest selectedRoute in a ref to prevent stale closure problems inside setInterval
    const selectedRouteRef = useRef(selectedRoute)

    useEffect(() => {
        selectedRouteRef.current = selectedRoute
    }, [selectedRoute])

    // Cleanup interval on unmount
    useEffect(() => {
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
            }
        }
    }, [])

    const lastCoordsRef = useRef(null)

    const handleRouteChange = (e) => {
        setSelectedRouteId(e.target.value)
    }

    const startSharing = () => {
        setIsSharing(true)
        setStatusMsg("Starting location sharing session...")
        sendLocation()
        intervalRef.current = setInterval(sendLocation, 5000)
    }

    const writeLiveLocation = (route, coords, extra = {}) => {
        const busId = profile?.assignedBusId || route.assignedBusId || extra.busId || "bus-01"
        const driverId = extra.driverId || route.driverId || profile?.name || "driver-01"
        const status = extra.status || "active"
        const speed = extra.speed ?? (status === "active" ? 22 : 0)
        const heading = extra.heading ?? 0

        lastCoordsRef.current = coords

        const payload = {
            lat: coords.lat,
            lng: coords.lng,
            timestamp: Date.now(),
            routeId: route.id,
            busId,
            driverId,
            speed,
            heading,
            status,
            simulated: extra.simulated ?? false,
        }
        const busPayload = {
            latitude: coords.lat,
            longitude: coords.lng,
            speed,
            heading,
            accuracy: extra.accuracy ?? 8,
            timestamp: payload.timestamp,
            routeId: route.id,
            driverId: driverId || "",
            status,
        }
        return set(ref(db, `live_locations/${route.id}`), payload).then(() =>
            set(ref(db, `liveLocations/${busId}`), busPayload).catch((err) => {
                console.warn("liveLocations write skipped:", err.message)
            })
        )
    }

    const sendLocation = () => {
        const route = selectedRouteRef.current
        if (!route) {
            setStatusMsg("Error: No route selected.")
            return
        }

        if (!navigator.geolocation) {
            setStatusMsg("Error: Geolocation is not supported by your browser.")
            setIsSharing(false)
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
                intervalRef.current = null
            }
            return
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude, speed, heading, accuracy } = position.coords

                writeLiveLocation(
                    route,
                    { lat: latitude, lng: longitude },
                    {
                        simulated: false,
                        speed: speed ? Math.round(speed * 3.6) : 20, // convert m/s to km/h or fallback
                        heading: heading || 0,
                        accuracy: accuracy || 0,
                        driverId: route.driverId || profile?.name,
                        status: "active",
                    }
                )
                    .then(() => {
                        setStatusMsg(`Live coordinates sent at ${new Date().toLocaleTimeString()}`)
                    })
                    .catch((err) => {
                        setStatusMsg(`Broadcast rejected by server: ${err.message}`)
                        setIsSharing(false)
                        if (intervalRef.current) clearInterval(intervalRef.current)
                    })
            },
            (error) => {
                setStatusMsg(`Error securing GPS: ${error.message}`)
            }
        )
    }

    const stopSharing = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
        }
        setIsSharing(false)
        setStatusMsg("Location sharing stopped.")

        // Broadcast offline status to immediately update passengers
        const route = selectedRouteRef.current
        if (route && lastCoordsRef.current) {
            writeLiveLocation(route, lastCoordsRef.current, { status: "offline", speed: 0 }).catch(() => {})
        }
    }


    return (
        <div className="driver-dashboard">
            <h2 style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" style={{ color: "var(--primary)" }}>
                    <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
                </svg>
                Driver Dashboard
            </h2>
            <p className="driver-subtitle">Share your live location with passengers</p>

            {/* Route selector */}
            <div className="driver-section">
                <label className="driver-label">Select Your Route:</label>
                <select
                    className="route-select"
                    value={selectedRoute?.id || ""}
                    onChange={handleRouteChange}
                    disabled={isSharing || !selectedRoute}
                >
                    {routes.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Selected route info */}
            <div className="driver-route-info">
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                    Source: {selectedRoute?.source || "—"}
                </p>
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                        <path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6h-5.6z"/>
                    </svg>
                    Destination: {selectedRoute?.destination || selectedRoute?.landmarks?.[selectedRoute.landmarks.length - 1]?.name}
                </p>
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--text-light)" }}>
                        <circle cx="12" cy="12" r="10" />
                        <circle cx="12" cy="12" r="3" fill="currentColor" />
                    </svg>
                    Total Stops: {selectedRoute?.landmarks?.length || 0}
                </p>
                <ol className="driver-landmarks">
                    {(selectedRoute?.landmarks || []).map((lm, i) => (
                        <li key={i}>{lm.name}</li>
                    ))}
                </ol>
            </div>

            {/* Live Passenger Occupancy Section (Driver UI) */}
            <DriverOccupancyControl
                busId={assignedBusId}
                busNumber={assignedBus?.busNumber || assignedBus?.registrationNumber || assignedBusId}
                fallbackCapacity={assignedBus?.capacity || 40}
                userProfile={profile}
                currentUser={user}
                isAdmin={isAdmin}
            />

            {/* Start / Stop buttons */}
            <div className="driver-buttons">
                {!isSharing ? (
                    <button className="start-btn" onClick={startSharing} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 14.5v-9l6 4.5-6 4.5z"/>
                        </svg>
                        Start Sharing Location
                    </button>
                ) : (
                    <button className="stop-btn" onClick={stopSharing} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4 14H8V8h8v8z"/>
                        </svg>
                        Stop Sharing Location
                    </button>
                )}
            </div>

            {/* Status message */}
            {statusMsg && <p className="driver-status">{statusMsg}</p>}
        </div>
    )
}

export default DriverDashboard
