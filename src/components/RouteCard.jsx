// =============================================
// ROUTE CARD COMPONENT
// =============================================
// Displays a single route as a card on the home page.
// onClick is called when user clicks the card.
// =============================================

function RouteCard({ route, onClick }) {
    return (
        <div className="route-card" onClick={() => onClick(route)}>
            {/* Bus icon and route name */}
            <div className="route-card-header">
                <span className="route-bus-icon" style={{ display: "inline-flex", alignItems: "center" }}>
                    <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor" style={{ color: "var(--primary)" }}>
                        <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
                    </svg>
                </span>
                <h3>{route.name}</h3>
            </div>

            {/* Source info */}
            <p className="route-source" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style={{ color: "var(--text-light)" }}>
                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                </svg>
                Source: {route.source}
            </p>

            {/* Number of stops */}
            <p className="route-stops" style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--text-light)" }}>
                    <circle cx="12" cy="12" r="10" />
                    <circle cx="12" cy="12" r="3" fill="currentColor" />
                </svg>
                {route.landmarks.length} Stops
            </p>

            {/* Landmarks preview (first 3) */}
            <div className="route-landmarks-preview">
                {route.landmarks.slice(0, 3).map((lm, i) => (
                    <span key={i} className="landmark-chip">{lm.name}</span>
                ))}
                {route.landmarks.length > 3 && (
                    <span className="landmark-chip more">+{route.landmarks.length - 3} more</span>
                )}
            </div>

            <button className="track-btn">Track Live →</button>
        </div>
    )
}

export default RouteCard
