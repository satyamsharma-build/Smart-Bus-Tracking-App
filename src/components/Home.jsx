// =============================================
// HOME PAGE (User/Student/Parent view)
// =============================================
// Shows all route cards with real-time Firebase live status badges.
// Clicking a card opens the synchronized RouteDetail page.
// =============================================

import { useState, useEffect } from "react"
import RouteCard from "./RouteCard"
import RouteDetail from "./RouteDetail"
import { useRoutes } from "../hooks/useAppData"
import { subscribeToAllRouteLiveLocations } from "../services/dataService"

function Home() {
    const { routes, loading } = useRoutes()
    const [selectedRoute, setSelectedRoute] = useState(null)
    const [liveRoutesMap, setLiveRoutesMap] = useState({})
    const [now, setNow] = useState(() => Date.now())

    // Real-time ticker for freshness checks
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 5000)
        return () => clearInterval(timer)
    }, [])

    // Real-time subscription to live_locations in Firebase RTDB
    useEffect(() => {
        const unsubscribe = subscribeToAllRouteLiveLocations((data) => {
            setLiveRoutesMap(data || {})
        })
        return () => {
            if (typeof unsubscribe === "function") unsubscribe()
        }
    }, [])

    if (selectedRoute) {
        return (
            <RouteDetail
                route={selectedRoute}
                onBack={() => setSelectedRoute(null)}
            />
        )
    }

    const activeLiveCount = Object.values(liveRoutesMap).filter(
        (loc) => loc?.timestamp && now - loc.timestamp < 60000 && loc.status !== "offline"
    ).length

    return (
        <div className="home-page">
            <div className="home-header">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                    <div>
                        <h2>Available Transit Corridors</h2>
                        <p>Select a route to track live bus movement, speed, and stops in real time</p>
                    </div>

                    <div className="home-live-fleet-indicator">
                        <span className="live-ping-dot"></span>
                        <strong>{activeLiveCount}</strong> {activeLiveCount === 1 ? "bus" : "buses"} broadcasting live right now
                    </div>
                </div>
            </div>

            <div className="routes-grid">
                {loading && routes.length === 0 ? (
                    <p className="route-source">Loading transit network...</p>
                ) : (
                    routes.map((route) => (
                        <RouteCard
                            key={route.id}
                            route={route}
                            liveData={liveRoutesMap[route.id]}
                            now={now}
                            onClick={setSelectedRoute}
                        />
                    ))
                )}
            </div>
        </div>
    )
}

export default Home
