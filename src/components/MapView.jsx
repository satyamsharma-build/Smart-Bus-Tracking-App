// =============================================
// MAP VIEW COMPONENT (Leaflet)
// =============================================
// Shows a Leaflet map with:
// - Landmark markers for all stops on the route
// - Road-based routing using leaflet-routing-machine (OSRM)
// - Click on map to add a new stop dynamically
// - A live bus marker that updates from Firebase in real-time
// - Smooth interpolation (lerp) along road coordinates
// - Recenter on bus control and live telemetry popup
// =============================================

import { useEffect, useRef, useCallback } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet-routing-machine/dist/leaflet-routing-machine.css"
import "leaflet-routing-machine"

// Fix Leaflet default icon paths with Vite bundler
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

// Custom vector marker with pulsing animated radar ring for the live bus
const createBusIcon = (heading = 0) =>
  L.divIcon({
    html: `
      <div class="custom-nav-marker">
        <div class="nav-pulse"></div>
        <div class="nav-dot" style="transform: rotate(${heading}deg);">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="white">
            <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
          </svg>
        </div>
      </div>
    `,
    className: "custom-leaflet-marker",
    iconSize: [48, 48],
    iconAnchor: [24, 24],
  })

function MapView({
  landmarks = [],
  setLandmarks,
  busLocation,
  liveData,
  busNumber = "Bus",
  statusInfo,
  nextStopIndex = 0,
}) {
  const mapRef = useRef(null)
  const mapInstance = useRef(null)
  const busMarkerRef = useRef(null)
  const routingControlRef = useRef(null)
  const stopsLayerRef = useRef(null)

  const prevLocationRef = useRef(null)
  const animFrameIdRef = useRef(null)
  const roadCoordinatesRef = useRef([])

  // Recenter map view to current bus or first stop
  const handleRecenter = useCallback(() => {
    if (!mapInstance.current) return
    if (busLocation) {
      mapInstance.current.setView([busLocation.lat, busLocation.lng], 14, {
        animate: true,
      })
    } else if (landmarks && landmarks.length > 0) {
      mapInstance.current.setView([landmarks[0].lat, landmarks[0].lng], 13, {
        animate: true,
      })
    }
  }, [busLocation, landmarks])

  // 1. Initialize map once on mount
  useEffect(() => {
    if (mapInstance.current) return

    const center =
      landmarks && landmarks[0]
        ? [landmarks[0].lat, landmarks[0].lng]
        : [22.3119, 73.1723] // Vadodara default center

    mapInstance.current = L.map(mapRef.current, {
      zoomControl: true,
    }).setView(center, 13)

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(mapInstance.current)

    // Layer group for stops
    stopsLayerRef.current = L.layerGroup().addTo(mapInstance.current)

    // Click to add stop dynamically
    mapInstance.current.on("click", (e) => {
      const { lat, lng } = e.latlng
      if (typeof setLandmarks === "function") {
        setLandmarks((prev) => [
          ...prev,
          { lat, lng, name: `New Stop ${prev.length + 1}` },
        ])
      }
    })

    // Initial bus marker
    if (busLocation) {
      busMarkerRef.current = L.marker([busLocation.lat, busLocation.lng], {
        icon: createBusIcon(liveData?.heading || 0),
        zIndexOffset: 1000,
      }).addTo(mapInstance.current)

      busMarkerRef.current.bindPopup(`
        <div style="font-family: sans-serif; min-width: 140px;">
          <div style="font-weight: bold; color: #1e3a8a; font-size: 13px;">${busNumber}</div>
          <div style="font-size: 12px; color: #475569; margin-top: 4px;">Status: <strong>${statusInfo?.label || "Tracking"}</strong></div>
          <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Speed: ${Math.round(liveData?.speed || 20)} km/h</div>
        </div>
      `)
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 2. Render and update route stops markers & road routing machine
  useEffect(() => {
    if (!mapInstance.current || !landmarks) return

    // Clear previous routing line
    if (routingControlRef.current) {
      mapInstance.current.removeControl(routingControlRef.current)
      routingControlRef.current = null
    }

    // Draw real road route connecting all landmarks via OSRM
    if (landmarks.length >= 2) {
      routingControlRef.current = L.Routing.control({
        waypoints: landmarks.map((lm) => L.latLng(lm.lat, lm.lng)),
        lineOptions: {
          styles: [
            { color: "#1e3a8a", opacity: 0.85, weight: 5 },
            { color: "#38bdf8", opacity: 0.6, weight: 2 },
          ],
        },
        addWaypoints: false,
        draggableWaypoints: false,
        show: false,
      }).addTo(mapInstance.current)

      routingControlRef.current.on("routesfound", (e) => {
        const routes = e.routes
        if (routes && routes[0]) {
          roadCoordinatesRef.current = routes[0].coordinates
        }
      })
    }

    // Update stop pins
    if (stopsLayerRef.current) {
      stopsLayerRef.current.clearLayers()

      landmarks.forEach((lm, index) => {
        const isNextStop = index === nextStopIndex
        const isFirst = index === 0
        const isLast = index === landmarks.length - 1

        const pinColor = isNextStop
          ? "#f97316"
          : isFirst
            ? "#10b981"
            : isLast
              ? "#ef4444"
              : "#1e3a8a"

        const stopIcon = L.divIcon({
          html: `
            <div style="
              background: ${pinColor};
              color: white;
              font-weight: 700;
              font-size: 11px;
              width: 24px;
              height: 24px;
              border-radius: 50%;
              display: flex;
              align-items: center;
              justify-content: center;
              border: 2px solid white;
              box-shadow: 0 2px 6px rgba(0,0,0,0.3);
              ${isNextStop ? "box-shadow: 0 0 0 4px rgba(249, 115, 22, 0.4);" : ""}
            ">
              ${index + 1}
            </div>
          `,
          className: "stop-pin-marker",
          iconSize: [24, 24],
          iconAnchor: [12, 12],
        })

        const marker = L.marker([lm.lat, lm.lng], { icon: stopIcon }).bindPopup(`
          <div style="font-family: sans-serif; font-size: 12px;">
            <strong>Stop ${index + 1}: ${lm.name}</strong>
            ${isNextStop ? '<div style="color: #f97316; font-weight: 600; margin-top: 3px;">➔ Next upcoming stop</div>' : ""}
          </div>
        `)
        stopsLayerRef.current.addLayer(marker)
      })
    }
  }, [landmarks, nextStopIndex])

  // 3. Smooth animated interpolation along road path when live bus coordinates update
  useEffect(() => {
    if (!mapInstance.current || !busLocation) return

    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current)
    }

    const startLatLng = prevLocationRef.current
      ? [prevLocationRef.current.lat, prevLocationRef.current.lng]
      : [busLocation.lat, busLocation.lng]
    const endLatLng = [busLocation.lat, busLocation.lng]

    prevLocationRef.current = busLocation

    const popupHtml = `
      <div style="font-family: sans-serif; min-width: 140px; padding: 2px;">
        <div style="font-weight: bold; color: #1e3a8a; font-size: 13px;">${busNumber}</div>
        <div style="font-size: 12px; color: #475569; margin-top: 4px;">Status: <strong>${statusInfo?.label || "Live"}</strong></div>
        <div style="font-size: 11px; color: #64748b; margin-top: 2px;">Speed: ${Math.round(liveData?.speed || 22)} km/h</div>
      </div>
    `

    if (!busMarkerRef.current) {
      busMarkerRef.current = L.marker(endLatLng, {
        icon: createBusIcon(liveData?.heading || 0),
        zIndexOffset: 1000,
      })
        .addTo(mapInstance.current)
        .bindPopup(popupHtml)
      mapInstance.current.setView(endLatLng, 14)
    } else {
      busMarkerRef.current.setIcon(createBusIcon(liveData?.heading || 0))
      busMarkerRef.current.setPopupContent(popupHtml)

      // Find path segment along road coordinates
      const startL = L.latLng(startLatLng[0], startLatLng[1])
      const endL = L.latLng(endLatLng[0], endLatLng[1])

      let segment = []
      const roadCoords = roadCoordinatesRef.current

      if (roadCoords && roadCoords.length > 0) {
        let startIndex = -1
        let minStartDist = Infinity
        let endIndex = -1
        let minEndDist = Infinity

        for (let i = 0; i < roadCoords.length; i++) {
          const dStart = startL.distanceTo(roadCoords[i])
          if (dStart < minStartDist) {
            minStartDist = dStart
            startIndex = i
          }
          const dEnd = endL.distanceTo(roadCoords[i])
          if (dEnd < minEndDist) {
            minEndDist = dEnd
            endIndex = i
          }
        }

        if (
          startIndex !== -1 &&
          endIndex !== -1 &&
          minStartDist < 250 &&
          minEndDist < 250
        ) {
          if (startIndex < endIndex) {
            segment = roadCoords.slice(startIndex, endIndex + 1)
          } else {
            segment = roadCoords.slice(endIndex, startIndex + 1).reverse()
          }
        }
      }

      // Smooth transition over 2.5 seconds
      const duration = 2500
      const startTime = performance.now()

      const step = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)
        const easeProgress = progress * (2 - progress)

        if (segment.length >= 2) {
          const targetIndex = Math.floor(easeProgress * (segment.length - 1))
          const currentPoint = segment[targetIndex]
          if (busMarkerRef.current && currentPoint) {
            busMarkerRef.current.setLatLng(currentPoint)
          }
        } else {
          const lat =
            startLatLng[0] + (endLatLng[0] - startLatLng[0]) * easeProgress
          const lng =
            startLatLng[1] + (endLatLng[1] - startLatLng[1]) * easeProgress
          if (busMarkerRef.current) {
            busMarkerRef.current.setLatLng([lat, lng])
          }
        }

        if (progress < 1) {
          animFrameIdRef.current = requestAnimationFrame(step)
        } else {
          if (busMarkerRef.current) {
            busMarkerRef.current.setLatLng(endLatLng)
          }
        }
      }

      animFrameIdRef.current = requestAnimationFrame(step)
    }

    // Smoothly follow the bus on map
    mapInstance.current.panTo(endLatLng, { animate: true, duration: 1 })

    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current)
      }
    }
  }, [busLocation, liveData, busNumber, statusInfo])

  return (
    <div style={{ position: "relative", width: "100%", height: "420px" }}>
      <div
        ref={mapRef}
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "14px",
          overflow: "hidden",
        }}
      />

      {/* Floating Recenter Button */}
      {busLocation && (
        <button
          type="button"
          className="map-recenter-btn"
          onClick={handleRecenter}
          title="Recenter on Bus"
          id="recenter-map-btn"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
            <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm8.94 3c-.46-4.17-3.77-7.48-7.94-7.94V1h-2v2.06C6.83 3.52 3.52 6.83 3.06 11H1v2h2.06c.46 4.17 3.77 7.48 7.94 7.94V23h2v-2.06c4.17-.46 7.48-3.77 7.94-7.94H23v-2h-2.06zM12 19c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z" />
          </svg>
          Recenter
        </button>
      )}
    </div>
  )
}

export default MapView