// =============================================
// DRIVER DASHBOARD
// =============================================
// Driver selects a route, then clicks "Start Sharing Location".
// Can choose between real GPS or browser route simulation.
// Every 5 seconds, route coordinates are sent to Firebase.
// Driver clicks "Stop Sharing Location" to stop.
// =============================================

import { useState, useRef, useEffect } from "react"
import { ref, set } from "firebase/database"
import { db } from "../firebase"
import routes from "../data/routes"

function DriverDashboard() {
    const [selectedRoute, setSelectedRoute] = useState(routes[0])
    const [isSharing, setIsSharing] = useState(false)
    const [useSimulation, setUseSimulation] = useState(true) // default to simulation for high-fidelity testing
    const [statusMsg, setStatusMsg] = useState("")
    
    const intervalRef = useRef(null)
    const simulateIndexRef = useRef(0)
    
    // Hold latest values in refs to prevent stale closure problems inside setInterval
    const selectedRouteRef = useRef(selectedRoute)
    const useSimulationRef = useRef(useSimulation)

    // Keep refs in sync
    useEffect(() => {
        selectedRouteRef.current = selectedRoute
    }, [selectedRoute])

    useEffect(() => {
        useSimulationRef.current = useSimulation
    }, [useSimulation])

    // Cleanup interval on unmount
    useEffect(() => {
        return () => {
            if (intervalRef.current) {
                clearInterval(intervalRef.current)
            }
        }
    }, [])

    const handleRouteChange = (e) => {
        const r = routes.find((r) => r.id === e.target.value)
        setSelectedRoute(r)
        simulateIndexRef.current = 0 // reset simulator step when route changes
    }

    const startSharing = () => {
        setIsSharing(true)
        setStatusMsg("Starting location sharing session...")
        sendLocation()
        intervalRef.current = setInterval(sendLocation, 5000)
    }

    const sendLocation = () => {
        const route = selectedRouteRef.current
        const simulationActive = useSimulationRef.current

        if (simulationActive) {
            const index = simulateIndexRef.current
            const targetStop = route.landmarks[index]

            if (targetStop) {
                set(ref(db, `live_locations/${route.id}`), {
                    lat: targetStop.lat,
                    lng: targetStop.lng,
                    timestamp: Date.now(),
                    routeId: route.id,
                    simulated: true,
                })

                setStatusMsg(`Landmark "${targetStop.name}" broadcasted at ${new Date().toLocaleTimeString()}`)
                simulateIndexRef.current = (index + 1) % route.landmarks.length
            } else {
                setStatusMsg("Error: Route has no landmarks.")
            }
        } else {
            // Real GPS location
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
                    const { latitude, longitude } = position.coords

                    set(ref(db, `live_locations/${route.id}`), {
                        lat: latitude,
                        lng: longitude,
                        timestamp: Date.now(),
                        routeId: route.id,
                        simulated: false,
                    })

                    setStatusMsg(`Live coordinates sent at ${new Date().toLocaleTimeString()}`)
                },
                (error) => {
                    setStatusMsg(`Error securing GPS: ${error.message}`)
                }
            )
        }
    }

    const stopSharing = () => {
        if (intervalRef.current) {
            clearInterval(intervalRef.current)
            intervalRef.current = null
        }
        setIsSharing(false)
        simulateIndexRef.current = 0
        setStatusMsg("Location sharing stopped.")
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
                    value={selectedRoute.id}
                    onChange={handleRouteChange}
                    disabled={isSharing}
                >
                    {routes.map((r) => (
                        <option key={r.id} value={r.id}>
                            {r.name}
                        </option>
                    ))}
                </select>
            </div>

            {/* Location Source Selector (Simulated vs Real GPS) */}
            <div className="driver-section">
                <label className="driver-label">Location Source Mode:</label>
                <div className="role-buttons" style={{ marginTop: "4px" }}>
                    <button
                        type="button"
                        className={`role-btn ${useSimulation ? "active" : ""}`}
                        onClick={() => setUseSimulation(true)}
                        disabled={isSharing}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                    >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M12 6v3l4-4-4-4v3c-4.42 0-8 3.58-8 8 0 1.57.46 3.03 1.24 4.26L6.7 14.8c-.45-.83-.7-1.79-.7-2.8 0-3.31 2.69-6 6-6zm6.76 1.74L17.3 9.2c.44.84.7 1.79.7 2.8 0 3.31-2.69 6-6 6v-3l-4 4 4 4v-3c4.42 0 8-3.58 8-8 0-1.57-.46-3.03-1.24-4.26z"/>
                        </svg>
                        Simulated Ride
                    </button>
                    <button
                        type="button"
                        className={`role-btn ${!useSimulation ? "active" : ""}`}
                        onClick={() => setUseSimulation(false)}
                        disabled={isSharing}
                        style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "8px" }}
                    >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                        </svg>
                        Real Device GPS
                    </button>
                </div>
            </div>

            {/* Selected route info */}
            <div className="driver-route-info">
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                    Source: {selectedRoute.source}
                </p>
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                        <path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6h-5.6z"/>
                    </svg>
                    Destination: {selectedRoute.destination || selectedRoute.landmarks[selectedRoute.landmarks.length - 1]?.name}
                </p>
                <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--text-light)" }}>
                        <circle cx="12" cy="12" r="10" />
                        <circle cx="12" cy="12" r="3" fill="currentColor" />
                    </svg>
                    Total Stops: {selectedRoute.landmarks.length}
                </p>
                <ol className="driver-landmarks">
                    {selectedRoute.landmarks.map((lm, i) => (
                        <li key={i}>{lm.name}</li>
                    ))}
                </ol>
            </div>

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
