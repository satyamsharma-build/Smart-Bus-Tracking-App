// =============================================
// ROUTE DETAIL & LIVE TRACKING PAGE
// =============================================
// Full real-time synchronization with Firebase Realtime Database.
// Features:
// - Live telemetry stream (lat, lng, speed, heading, timestamp, simulated)
// - Dynamic freshness detection (Live / Idle / Offline) with live-ticker
// - Resolved Bus, Driver, and phone contact from live RTDB assignments
// - Proximity & Next Stop detection with Haversine ETA calculations
// - Progress tracking along route stops
// =============================================

import { useEffect, useState, useMemo, useCallback } from "react"
import { subscribeToLiveLocation, subscribeToBusLiveLocation } from "../services/dataService"
import { useAssignments, useBuses, useDrivers } from "../hooks/useAppData"
import { useBusOccupancy } from "../services/occupancyService"
import { findStopProgress, getLiveStatus, formatEta, calculateEtaMinutes } from "../utils/trackingUtils"
import MapView from "./MapView"

function RouteDetail({ route, onBack }) {
    // Dynamic database records for active driver/bus assignments
    const { assignments } = useAssignments()
    const { buses } = useBuses()
    const { drivers } = useDrivers()

    // Real-time telemetry from Firebase
    const [liveData, setLiveData] = useState(null)
    const [busLiveData, setBusLiveData] = useState(null)
    const [extraStops, setExtraStops] = useState([])
    const [now, setNow] = useState(() => Date.now())

    // Landmarks combined with dynamically added stops
    const landmarks = useMemo(() => {
        const base = route?.landmarks || []
        return extraStops.length > 0 ? [...base, ...extraStops] : base
    }, [route?.landmarks, extraStops])

    const handleAddStop = useCallback((newStopsUpdater) => {
        if (typeof newStopsUpdater === "function") {
            setExtraStops((prev) => {
                const currentCombined = [...(route?.landmarks || []), ...prev]
                const updated = newStopsUpdater(currentCombined)
                return updated.slice(route?.landmarks?.length || 0)
            })
        }
    }, [route?.landmarks])

    // Update real-time ticker every 1 second for live freshness countdown
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000)
        return () => clearInterval(timer)
    }, [])

    // 1. Subscribe to Firebase live_locations/{routeId}
    useEffect(() => {
        if (!route?.id) return

        const unsubscribeRouteLoc = subscribeToLiveLocation(route.id, (data) => {
            setLiveData(data)
        })

        return () => {
            if (typeof unsubscribeRouteLoc === "function") unsubscribeRouteLoc()
        }
    }, [route?.id])

    // 2. Resolve assigned bus and driver from assignments or fallback to route record
    const activeAssignment = useMemo(() => {
        if (!assignments?.length || !route?.id) return null
        return assignments.find((a) => a.routeId === route.id && a.status === "active") || null
    }, [assignments, route])

    const activeBus = useMemo(() => {
        const targetBusId = activeAssignment?.busId || route?.assignedBusId || route?.busId || liveData?.busId
        if (!targetBusId) return null
        return buses.find((b) => b.id === targetBusId || b.busNumber === targetBusId) || null
    }, [activeAssignment, route, buses, liveData?.busId])

    const targetBusId = activeBus?.id || activeAssignment?.busId || route?.assignedBusId || route?.busId || liveData?.busId || "bus-01"
    const busOccupancy = useBusOccupancy(targetBusId, activeBus?.capacity || 40)

    const activeDriver = useMemo(() => {
        const targetDriverId = activeAssignment?.driverId || route?.driverId || liveData?.driverId
        if (!targetDriverId) return null
        return drivers.find((d) => d.id === targetDriverId) || null
    }, [activeAssignment, route, drivers, liveData?.driverId])

    // 3. Optional secondary subscription to liveLocations/{busId} if available
    useEffect(() => {
        const busId = activeBus?.id || liveData?.busId || route?.busId
        if (!busId) return

        const unsubscribeBusLoc = subscribeToBusLiveLocation(busId, (data) => {
            if (data) setBusLiveData(data)
        })

        return () => {
            if (typeof unsubscribeBusLoc === "function") unsubscribeBusLoc()
        }
    }, [activeBus?.id, liveData?.busId, route?.busId])

    // Coordinated bus location object for MapView
    const busLocation = useMemo(() => {
        if (liveData && typeof liveData.lat === "number" && typeof liveData.lng === "number") {
            return { lat: liveData.lat, lng: liveData.lng }
        }
        if (busLiveData && typeof busLiveData.latitude === "number" && typeof busLiveData.longitude === "number") {
            return { lat: busLiveData.latitude, lng: busLiveData.longitude }
        }
        return null
    }, [liveData, busLiveData])

    // Effective telemetry values
    const effectiveTimestamp = liveData?.timestamp || busLiveData?.timestamp || null
    const effectiveStatus = liveData?.status || busLiveData?.status || null
    const effectiveSpeed = typeof liveData?.speed === "number" 
        ? liveData.speed 
        : typeof busLiveData?.speed === "number" 
            ? busLiveData.speed 
            : null
    const effectiveHeading = liveData?.heading ?? busLiveData?.heading ?? 0
    const isSimulated = liveData?.simulated ?? false

    // Real-time freshness status (Live / Idle / Offline)
    const statusInfo = useMemo(() => {
        return getLiveStatus(effectiveTimestamp, effectiveStatus, now)
    }, [effectiveTimestamp, effectiveStatus, now])

    // Next Stop & Distance & ETA Calculation
    const stopProgress = useMemo(() => {
        if (!busLocation) {
            return {
                nearestIndex: -1,
                nextStopIndex: 0,
                nextStop: landmarks[0] || null,
                distanceToNextKm: 0,
                totalRemainingDistanceKm: 0,
            }
        }
        return findStopProgress(busLocation, landmarks)
    }, [busLocation, landmarks])

    const etaMinutesNext = useMemo(() => {
        return calculateEtaMinutes(stopProgress.distanceToNextKm, effectiveSpeed)
    }, [stopProgress.distanceToNextKm, effectiveSpeed])

    const etaMinutesTotal = useMemo(() => {
        return calculateEtaMinutes(stopProgress.totalRemainingDistanceKm, effectiveSpeed)
    }, [stopProgress.totalRemainingDistanceKm, effectiveSpeed])

    // Driver display info
    const driverDisplayName = activeDriver?.name || route?.driver || route?.Driver || "Assigned Driver"
    const driverPhone = activeDriver?.phone || "+91-98765-43210"
    const busDisplayNumber = activeBus?.busNumber || route?.busId || "GJ-06-MC-9300"
    const busCapacity = activeBus?.capacity ? `${activeBus.capacity} Seats` : "Standard Coach"

    const handleCallDriver = () => {
        if (driverPhone) {
            window.location.href = `tel:${driverPhone}`
        } else {
            alert(`Calling driver ${driverDisplayName}...`)
        }
    }

    const liveTelemetryForMap = useMemo(() => ({
        ...liveData,
        speed: effectiveSpeed,
        heading: effectiveHeading,
    }), [liveData, effectiveSpeed, effectiveHeading])

    return (
        <div className="route-detail">
            {/* Top Navigation & Route Title */}
            <div className="route-detail-topbar">
                <button className="back-btn" onClick={onBack} id="back-to-routes-btn">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                        <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
                    </svg>
                    Back to Routes
                </button>

                <div className="route-detail-title-block">
                    <div className="route-tag-pill">
                        {route?.routeNumber || route?.id?.toUpperCase()}
                    </div>
                    <h2>{route?.name || route?.routeName}</h2>
                    <span className="route-detail-corridor">
                        <span className="corridor-dot origin"></span>
                        {route?.source || route?.origin || "Origin"}
                        <span className="corridor-arrow">➔</span>
                        <span className="corridor-dot destination"></span>
                        {route?.destination || "Destination"}
                    </span>
                </div>
            </div>

            {/* Split Panel Layout */}
            <div className="route-detail-content">
                {/* Left Panel: Live Telemetry, Driver Info & Route Stops */}
                <div className="route-detail-left-panel">
                    {/* Live Telemetry Summary Card */}
                    <div className="live-telemetry-card">
                        <div className="telemetry-header">
                            <div className="telemetry-status-group">
                                <span className={`live-status-pill ${statusInfo.badgeClass}`}>
                                    {statusInfo.status === "active" && <span className="pulse-ping-ring"></span>}
                                    <span className="status-ping-dot"></span>
                                    {statusInfo.label}
                                </span>
                                {isSimulated && statusInfo.status === "active" && (
                                    <span className="telemetry-mode-chip">Simulated Feed</span>
                                )}
                                {!isSimulated && statusInfo.status === "active" && (
                                    <span className="telemetry-mode-chip gps">Device GPS</span>
                                )}
                            </div>
                            <span className="telemetry-relative-time">
                                🕒 {statusInfo.relativeTime}
                            </span>
                        </div>

                        {/* 3-Column Real-time KPI Stats */}
                        <div className="telemetry-kpi-row">
                            <div className="telemetry-kpi">
                                <span className="kpi-label">Current Speed</span>
                                <span className="kpi-data highlight">
                                    {statusInfo.status === "active"
                                        ? `${Math.round(effectiveSpeed ?? 22)} km/h`
                                        : "0 km/h"}
                                </span>
                            </div>

                            <div className="telemetry-kpi">
                                <span className="kpi-label">Next Stop ETA</span>
                                <span className="kpi-data">
                                    {statusInfo.status === "active" ? formatEta(etaMinutesNext) : "—"}
                                </span>
                            </div>

                            <div className="telemetry-kpi">
                                <span className="kpi-label">Trip Remaining</span>
                                <span className="kpi-data">
                                    {statusInfo.status === "active" 
                                        ? `${stopProgress.totalRemainingDistanceKm} km (${formatEta(etaMinutesTotal)})` 
                                        : "—"}
                                </span>
                            </div>
                        </div>

                        {/* Next upcoming stop callout banner */}
                        {statusInfo.status === "active" && stopProgress.nextStop && (
                            <div className="next-stop-callout">
                                <div className="next-stop-icon">🎯</div>
                                <div className="next-stop-info">
                                    <span className="next-stop-sub">Next Stop on Route</span>
                                    <span className="next-stop-title">{stopProgress.nextStop.name}</span>
                                </div>
                                <div className="next-stop-dist">
                                    {stopProgress.distanceToNextKm} km away
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Bus & Driver Card */}
                    <div className="route-info-card">
                        <div className="card-header">
                            <div className="driver-avatar-container">
                                <div className="driver-avatar">
                                    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                                        <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                                    </svg>
                                </div>
                                <div className="driver-info-meta">
                                    <span className="driver-label">Assigned Driver</span>
                                    <h3 className="driver-name">{driverDisplayName}</h3>
                                </div>
                            </div>

                            <button 
                                className="card-action-btn-call" 
                                onClick={handleCallDriver}
                                title={`Call ${driverDisplayName}`}
                                id="call-driver-btn"
                            >
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
                                </svg>
                                Call Driver
                            </button>
                        </div>

                        <div className="card-details-list">
                            <div className="card-detail-item">
                                <span className="detail-icon">
                                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                        <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z" />
                                    </svg>
                                </span>
                                <div className="detail-text">
                                    <span className="detail-label">Vehicle Registration</span>
                                    <span className="detail-value">{busDisplayNumber} · {busCapacity}</span>
                                </div>
                            </div>

                            <div className="card-detail-item">
                                <span className="detail-icon">
                                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                                    </svg>
                                </span>
                                <div className="detail-text">
                                    <span className="detail-label">Final Destination</span>
                                    <span className="detail-value">{route?.destination || "Final Campus Stop"}</span>
                                </div>
                            </div>

                            {effectiveTimestamp && (
                                <div className="card-detail-item">
                                    <span className="detail-icon">
                                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                            <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.59 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
                                        </svg>
                                    </span>
                                    <div className="detail-text">
                                        <span className="detail-label">Last Database Sync</span>
                                        <span className="detail-value">
                                            {new Date(effectiveTimestamp).toLocaleTimeString([], {
                                                hour: "2-digit",
                                                minute: "2-digit",
                                                second: "2-digit",
                                            })}
                                        </span>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Live Passenger Occupancy & Seat Availability (Requirement 7) */}
                    <div className="route-occupancy-card">
                        <div className="occupancy-card-header">
                            <div className="occupancy-header-left">
                                <div className="occupancy-bus-avatar">
                                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                                        <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
                                    </svg>
                                </div>
                                <div>
                                    <span className="occupancy-section-eyebrow">LIVE PASSENGER OCCUPANCY</span>
                                    <h3 className="occupancy-section-title">
                                        {busDisplayNumber}
                                    </h3>
                                </div>
                            </div>
                            <span className={`occupancy-status-pill ${busOccupancy.statusVariant}`}>
                                <span className={`occupancy-dot ${busOccupancy.statusVariant}`}></span>
                                {busOccupancy.isFull
                                    ? "Bus Full"
                                    : busOccupancy.percent >= 75
                                    ? "Filling Fast"
                                    : "Seats Available"}
                            </span>
                        </div>

                        {/* Live Count Display: Current Occupancy & Available Seats */}
                        <div className="occupancy-metrics-grid">
                            <div className="occupancy-metric-tile main">
                                <span className="occupancy-metric-label">Current Occupancy</span>
                                <div className="occupancy-counter-large">
                                    <span className="counter-val current">{busOccupancy.currentOccupancy}</span>
                                    <span className="counter-slash">/</span>
                                    <span className="counter-val capacity">{busOccupancy.capacity}</span>
                                </div>
                            </div>

                            <div className="occupancy-metric-tile secondary">
                                <span className="occupancy-metric-label">Available Seats</span>
                                <div className="occupancy-avail-large">
                                    <span className={`counter-val ${busOccupancy.availableSeats === 0 ? "zero" : "avail"}`}>
                                        {busOccupancy.availableSeats}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Visual Occupancy Bar */}
                        <div className="occupancy-bar-container">
                            <div className="occupancy-bar-track">
                                <div
                                    className={`occupancy-bar-fill ${busOccupancy.statusVariant}`}
                                    style={{ width: `${busOccupancy.percent}%` }}
                                />
                            </div>
                            <div className="occupancy-bar-labels">
                                <span>0</span>
                                <span className="occupancy-percent-label">{busOccupancy.percent}% Full · {busOccupancy.availableSeats} seats open</span>
                                <span>{busOccupancy.capacity}</span>
                            </div>
                        </div>
                    </div>

                    {/* Ordered Route Stops with Live Progress */}
                    <div className="landmarks-section">
                        <div className="landmarks-header-row">
                            <h3>Route Stops ({landmarks.length})</h3>
                            {statusInfo.status === "active" && (
                                <span className="landmarks-progress-hint">
                                    Stop {stopProgress.nextStopIndex + 1} of {landmarks.length}
                                </span>
                            )}
                        </div>

                        <ol className="landmarks-list">
                            {landmarks.map((lm, i) => {
                                const isNext = statusInfo.status === "active" && i === stopProgress.nextStopIndex
                                const isPassed = statusInfo.status === "active" && i < stopProgress.nextStopIndex

                                return (
                                    <li 
                                        key={i} 
                                        className={`landmark-item ${isNext ? "is-next" : ""} ${isPassed ? "is-passed" : ""}`}
                                    >
                                        <span className="landmark-dot">
                                            {isPassed ? "✓" : i + 1}
                                        </span>
                                        <div className="landmark-info-col">
                                            <span className="landmark-name">{lm.name}</span>
                                            {isNext && (
                                                <span className="landmark-next-badge">
                                                    Arriving next · {stopProgress.distanceToNextKm} km
                                                </span>
                                            )}
                                        </div>
                                    </li>
                                )
                            })}
                        </ol>
                    </div>
                </div>

                {/* Right Panel: Live Interactive Map */}
                <div className="route-detail-right-panel">
                    <div className="map-container-wrapper">
                        {/* Live Floating Status Header over Map */}
                        <div className="map-floating-status-bar">
                            <div className="map-status-left">
                                <span className={`status-indicator-dot ${statusInfo.badgeClass}`}></span>
                                <span className="map-status-title">
                                    {statusInfo.status === "active"
                                        ? `Bus Active · ${busDisplayNumber}`
                                        : statusInfo.status === "idle"
                                            ? "Bus Signal Idle"
                                            : "Bus Currently Offline"}
                                </span>
                            </div>
                            <span className="map-status-right">
                                {statusInfo.status === "active" ? (
                                    <>📡 Live Stream</>
                                ) : (
                                    <>Awaiting GPS broadcast</>
                                )}
                            </span>
                        </div>

                        <MapView 
                            landmarks={landmarks} 
                            setLandmarks={handleAddStop} 
                            busLocation={busLocation}
                            liveData={liveTelemetryForMap}
                            busNumber={busDisplayNumber}
                            statusInfo={statusInfo}
                            nextStopIndex={stopProgress.nextStopIndex}
                        />
                    </div>
                </div>
            </div>
        </div>
    )
}

export default RouteDetail
