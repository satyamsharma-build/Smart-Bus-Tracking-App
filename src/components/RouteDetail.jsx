// =============================================
// ROUTE DETAIL PAGE
// =============================================
// Shows full route info + live map for a selected route.
// Listens to Firebase Realtime DB for live bus location.
// busLocation updates automatically when driver shares location.
// =============================================

import { useEffect, useState } from "react"
import { ref, onValue } from "firebase/database"
import { db } from "../firebase"
import MapView from "./MapView"

function RouteDetail({ route, onBack }) {
    // Live bus location from Firebase
    const [busLocation, setBusLocation] = useState(null)
    const [lastUpdated, setLastUpdated] = useState(null)
    const [landmarks, setLandmarks] = useState(route.landmarks) // For MapView


    useEffect(() => {
        // Listen to live_locations/{routeId} in Firebase Realtime DB
        const locationRef = ref(db, `live_locations/${route.id}`)

        // onValue fires every time the data changes (real-time)
        const unsubscribe = onValue(locationRef, (snapshot) => {
            const data = snapshot.val()
            if (data) {
                setBusLocation({ lat: data.lat, lng: data.lng })
                setLastUpdated(new Date(data.timestamp).toLocaleTimeString())
            }
        })

        // Cleanup listener when component unmounts
        return () => unsubscribe()
    }, [route.id])

    return (
        <div className="route-detail">
            {/* Back button */}
            <button className="back-btn" onClick={onBack}>
                ← Back to Routes
            </button>

            <div className="route-detail-header">
                <h2>{route.name}</h2>
                <p className="route-detail-source" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                    Source: {route.source}
                </p>
            </div>

            {/* Split Panel Layout */}
            <div className="route-detail-content">
                {/* Left Panel: Route Info Card & Stops */}
                <div className="route-detail-left-panel">
                    
                    {/* Beautiful, styled info card */}
                    <div className="route-info-card">
                         <div className="card-header">
                              <div className="driver-avatar-container">
                                   <div className="driver-avatar">
                                       <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" style={{ color: "var(--primary)" }}>
                                           <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/>
                                       </svg>
                                   </div>
                                   <div className="driver-info-meta">
                                        <span className="driver-label">Driver</span>
                                        <h3 className="driver-name">{route.driver || route.Driver || "Amit Kumar"}</h3>
                                   </div>
                              </div>
                              <div className="live-status-badge-container">
                                   {busLocation ? (
                                       <span className="live-badge-glow">
                                            <span className="pulse-dot"></span> Live
                                       </span>
                                   ) : (
                                       <span className="offline-badge-static">Offline</span>
                                   )}
                              </div>
                         </div>
                         
                         <div className="card-details-list">
                              <div className="card-detail-item">
                                   <span className="detail-icon">
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style={{ color: "var(--primary)" }}>
                                            <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
                                        </svg>
                                   </span>
                                   <div className="detail-text">
                                        <span className="detail-label">Bus ID / License</span>
                                        <span className="detail-value">{route.busId || "GJ-06-MC-9300"}</span>
                                   </div>
                              </div>
                              <div className="card-detail-item">
                                   <span className="detail-icon">
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style={{ color: "var(--primary)" }}>
                                            <path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6h-5.6z"/>
                                        </svg>
                                   </span>
                                   <div className="detail-text">
                                        <span className="detail-label">Destination</span>
                                        <span className="detail-value">{route.destination || "Final Stop"}</span>
                                   </div>
                              </div>
                              <div className="card-detail-item">
                                   <span className="detail-icon">
                                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style={{ color: "var(--primary)" }}>
                                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                                        </svg>
                                   </span>
                                   <div className="detail-text">
                                        <span className="detail-label">Route Path</span>
                                        <span className="detail-value">{route.source} to {route.destination || "Final Stop"}</span>
                                   </div>
                              </div>
                              {lastUpdated && (
                                  <div className="card-detail-item">
                                       <span className="detail-icon">
                                            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" style={{ color: "var(--primary)" }}>
                                                <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.59 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/>
                                            </svg>
                                       </span>
                                       <div className="detail-text">
                                            <span className="detail-label">Last Updated</span>
                                            <span className="detail-value">{lastUpdated}</span>
                                       </div>
                                  </div>
                              )}
                         </div>
                         
                         <div className="card-actions">
                              <button className="card-action-btn primary" onClick={() => alert(`Calling driver ${route.driver || "Amit Kumar"}...`)}>
                                   <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" style={{ marginRight: "4px" }}>
                                        <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>
                                   </svg>
                                   Call Driver
                              </button>
                         </div>
                    </div>

                    {/* Landmarks list in order */}
                    <div className="landmarks-section">
                        <h3>Route Stops</h3>
                        <ol className="landmarks-list">
                            {route.landmarks.map((lm, i) => (
                                <li key={i} className="landmark-item">
                                    <span className="landmark-dot">{i + 1}</span>
                                    <span className="landmark-name">{lm.name}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                </div>

                {/* Right Panel: Live Map */}
                <div className="route-detail-right-panel">
                    <div className="map-container-wrapper">
                        <div className="map-badge-overlay">
                            📍 Live tracking Map
                        </div>
                        <MapView 
                            landmarks={landmarks} 
                            setLandmarks={setLandmarks} 
                            busLocation={busLocation} 
                        />
                    </div>
                </div>
            </div>
        </div>
    )
}

export default RouteDetail
