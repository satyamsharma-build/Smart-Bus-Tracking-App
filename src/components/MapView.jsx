// =============================================
// MAP VIEW COMPONENT (Leaflet)
// =============================================
// Shows a Leaflet map with:
// - Landmark markers for all stops on the route
// - Road-based routing using leaflet-routing-machine
// - Click on map to add a new stop dynamically
// - A live bus marker that updates from Firebase
// =============================================

import { useEffect, useRef } from "react"
import L from "leaflet"
import "leaflet/dist/leaflet.css"
import "leaflet-routing-machine/dist/leaflet-routing-machine.css"
import "leaflet-routing-machine" 

// Fix Leaflet's default icon path issue with Vite/Webpack
delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
})

// Custom professional vector map marker with radial pulse
const busIcon = L.divIcon({
  html: `
    <div class="custom-nav-marker">
      <div class="nav-pulse"></div>
      <div class="nav-dot">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="white">
          <path d="M18 11V5c0-1.66-1.34-3-3-3H9C7.34 2 6 3.34 6 5v6c-.55 0-1 .45-1 1v5c0 1.1.9 2 2 2v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h4v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1c1.1 0 2-.9 2-2v-5c0-.55-.45-1-1-1zm-2 6H8v-2h8v2zm0-4H8V5h8v8z"/>
        </svg>
      </div>
    </div>
  `,
  className: "custom-leaflet-marker",
  iconSize: [48, 48],
  iconAnchor: [24, 24],
})

function MapView({ landmarks, setLandmarks, busLocation }) {
  const mapRef = useRef(null)           // div element ref
  const mapInstance = useRef(null)    // Leaflet map instance
  const busMarkerRef = useRef(null)   // live bus marker
  const routingControlRef = useRef(null) // Routing control instance ref

  const prevLocationRef = useRef(null)
  const animFrameIdRef = useRef(null)

  // 1. Initialize map once on mount
  useEffect(() => {
    if (mapInstance.current) return // If already initialized, stop here

    // Center map on first landmark or fallback to default coordinates
    const center = landmarks && landmarks[0]
      ? [landmarks[0].lat, landmarks[0].lng]
      : [22.3119, 73.1723]

    // Create Leaflet map
    mapInstance.current = L.map(mapRef.current).setView(center, 13)

    // Add OpenStreetMap tiles
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(mapInstance.current)

    // Map Click Event Listener (Safe to add now)
    mapInstance.current.on('click', (e) => {
      const { lat, lng } = e.latlng;
      
      if (typeof setLandmarks === 'function') {
        setLandmarks(prev => {
          const newStop = {
            lat,
            lng,
            name: `New Stop ${prev.length + 1}`
          };
          return [...prev, newStop];
        });
      }
    });

    // Add initial bus marker (if busLocation exists on mount)
    if (busLocation) {
      busMarkerRef.current = L.marker([busLocation.lat, busLocation.lng], {
        icon: busIcon,
      })
        .addTo(mapInstance.current)
        .bindPopup("Live Tracking Active")
    }

    // Cleanup on unmount
    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove()
        mapInstance.current = null
      }
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current)
      }
    }
  }, []); // Run only once

  // 2. Dynamic Update for Landmarks & Roads (Triggers whenever landmarks change)
  const roadCoordinatesRef = useRef([])

  useEffect(() => {
    if (!mapInstance.current || !landmarks) return

    // Clear previous routing line if it exists
    if (routingControlRef.current) {
      mapInstance.current.removeControl(routingControlRef.current)
    }

    // Draw a real road route connecting all landmarks
    if (landmarks.length >= 2) {
      routingControlRef.current = L.Routing.control({
        waypoints: landmarks.map(lm => L.latLng(lm.lat, lm.lng)),
        lineOptions: {
          styles: [{ color: '#1e3a8a', weight: 4 }]
        },
        addWaypoints: false, 
        draggableWaypoints: false,
        show: false 
      }).addTo(mapInstance.current);

      // Listen for computed road coordinate results from OSRM
      routingControlRef.current.on('routesfound', (e) => {
        const routes = e.routes;
        if (routes && routes[0]) {
          roadCoordinatesRef.current = routes[0].coordinates; // Array of LatLng nodes
        }
      });
    }
  }, [landmarks])

  // 3. Update bus marker whenever busLocation changes with smooth interpolation (lerp along the road)
  useEffect(() => {
    if (!mapInstance.current || !busLocation) return

    // Cancel any active animation loops
    if (animFrameIdRef.current) {
      cancelAnimationFrame(animFrameIdRef.current)
    }

    const startLatLng = prevLocationRef.current 
      ? [prevLocationRef.current.lat, prevLocationRef.current.lng] 
      : [busLocation.lat, busLocation.lng]
    const endLatLng = [busLocation.lat, busLocation.lng]

    // Save current location as previous for next tick
    prevLocationRef.current = busLocation

    if (!busMarkerRef.current) {
      // First placement on the map
      busMarkerRef.current = L.marker(endLatLng, {
        icon: busIcon,
      })
        .addTo(mapInstance.current)
        .bindPopup("Live Tracking Active")
      mapInstance.current.setView(endLatLng, 14)
    } else {
      // Find the segment coordinates along the route line to follow the roads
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
          minStartDist < 100 && 
          minEndDist < 100
        ) {
          if (startIndex < endIndex) {
            segment = roadCoords.slice(startIndex, endIndex + 1)
          } else {
            segment = roadCoords.slice(endIndex, startIndex + 1).reverse()
          }
        }
      }

      // Animate position transition smoothly over 3 seconds (3000ms)
      const duration = 3000 
      const startTime = performance.now()

      const step = (now) => {
        const elapsed = now - startTime
        const progress = Math.min(elapsed / duration, 1)

        // Ease-out progress check
        const easeProgress = progress * (2 - progress)

        if (segment.length >= 2) {
          // Slide along intermediate road coordinates
          const targetIndex = Math.floor(easeProgress * (segment.length - 1))
          const currentPoint = segment[targetIndex]
          if (busMarkerRef.current && currentPoint) {
            busMarkerRef.current.setLatLng(currentPoint)
          }
        } else {
          // Fallback to straight-line interpolation if routing data is unavailable
          const lat = startLatLng[0] + (endLatLng[0] - startLatLng[0]) * easeProgress
          const lng = startLatLng[1] + (endLatLng[1] - startLatLng[1]) * easeProgress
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

    // Pan map to follow the bus
    mapInstance.current.panTo(endLatLng)

    // Cleanup animation on unmount
    return () => {
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current)
      }
    }
  }, [busLocation])

  return (
    <div
      ref={mapRef}
      style={{ width: "100%", height: "400px", borderRadius: "12px" }}
    />
  )
}

export default MapView