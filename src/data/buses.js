import { fallbackBuses } from "./vadodaraDataset"

const buses = fallbackBuses.map((bus) => ({
  id: bus.busNumber,
  driver: bus.driverId,
  location: bus.routeId,
  status: bus.status === "active" ? "On Route" : bus.status,
  coords: { lat: 22.3107, lng: 73.181 },
}))

export default buses
