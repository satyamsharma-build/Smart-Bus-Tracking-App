// Maps Firebase route records to the existing UI shape
// (id, name, source, destination, driver, busId, landmarks).

export function stopsToLandmarks(stops) {
  if (!stops) return []
  const list = Array.isArray(stops) ? stops : Object.values(stops)
  return list
    .filter(Boolean)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((stop) => ({
      name: stop.name,
      lat: stop.lat ?? stop.latitude,
      lng: stop.lng ?? stop.longitude,
    }))
}

export function toUiRoute(routeId, record) {
  if (!record) return null
  const landmarks =
    Array.isArray(record.landmarks) && record.landmarks.length
      ? record.landmarks
      : stopsToLandmarks(record.stops)

  const origin = record.origin || record.source || landmarks[0]?.name || ""
  const destination =
    record.destination || landmarks[landmarks.length - 1]?.name || ""

  return {
    id: record.id || routeId,
    routeNumber: record.routeNumber || "",
    routeName: record.routeName || record.name || "",
    name: record.name || record.routeName || routeId,
    origin,
    source: record.source || origin,
    destination,
    status: record.status || "active",
    driver: record.driver || "",
    driverId: record.driverId || "",
    busId: record.busId || "",
    assignedBusId: record.assignedBusId || "",
    totalStops: record.totalStops || landmarks.length,
    stops: record.stops || {},
    landmarks,
  }
}

export function routesRecordToList(routesValue) {
  if (!routesValue) return []
  if (Array.isArray(routesValue)) {
    return routesValue.map((route, index) => toUiRoute(route.id || `route-${index + 1}`, route)).filter(Boolean)
  }
  return Object.entries(routesValue)
    .map(([id, record]) => toUiRoute(id, record))
    .filter(Boolean)
    .sort((a, b) => String(a.id).localeCompare(String(b.id), undefined, { numeric: true }))
}
