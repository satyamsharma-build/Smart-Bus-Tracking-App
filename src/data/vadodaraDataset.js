// =============================================
// VADODARA DEMO DATASET (Phase 1)
// =============================================
// Uses real Vadodara area / corridor names for a demo fleet.
// These are NOT official VMC/VSCDL live timetables or route numbers.
// route-1 keeps the existing road-snapped coordinates so the simulator
// and Leaflet tracking continue to work unchanged.
// =============================================

const DISCLAIMER =
  "Demo city corridors using real Vadodara area names. Not official VMC/VSCDL schedules."

const FIRST_NAMES = [
  "Aarav", "Vihaan", "Aditya", "Kabir", "Arjun", "Reyansh", "Vivaan", "Shaurya",
  "Ishaan", "Advait", "Harsh", "Parth", "Yash", "Meet", "Jay", "Karan",
  "Nirav", "Dhruv", "Het", "Om", "Ananya", "Isha", "Diya", "Kiara",
  "Myra", "Anika", "Riya", "Saanvi", "Aanya", "Navya", "Priya", "Mansi",
  "Krisha", "Jahnvi", "Nidhi", "Pooja", "Neha", "Kavya", "Smit", "Rudra",
]

const LAST_NAMES = [
  "Patel", "Shah", "Mehta", "Joshi", "Desai", "Trivedi", "Bhatt", "Raval",
  "Parmar", "Solanki", "Chauhan", "Dave", "Vyas", "Pandya", "Amin", "Rana",
]

function personName(i) {
  return `${FIRST_NAMES[i % FIRST_NAMES.length]} ${LAST_NAMES[i % LAST_NAMES.length]}`
}

function phone(i) {
  return `+91-98000${String(10000 + i).slice(-5)}`
}

function pad(n, size = 2) {
  return String(n).padStart(size, "0")
}

function stop(name, lat, lng, order) {
  return { id: `stop-${order + 1}`, name, lat, lng, order }
}

function corridor({
  id,
  number,
  origin,
  destination = "KPGU University Campus",
  via,
  stops: rawStops,
  driverName,
  busNumber,
  driverId,
  busId,
}) {
  const kpguStopName = "KPGU University Campus"
  const hasKpgu = rawStops.some((s) => s.name.includes("KPGU"))
  const stops = hasKpgu
    ? rawStops
    : [
        ...rawStops,
        stop(kpguStopName, 22.183, 73.193, rawStops.length),
      ]
  const finalDestination = destination || kpguStopName
  const landmarks = stops.map((s) => ({ name: s.name, lat: s.lat, lng: s.lng }))
  const routeName = `${origin} – ${finalDestination}`
  return {
    id,
    routeNumber: number,
    routeName,
    name: `${number} ${routeName}`,
    origin,
    destination: finalDestination,
    source: origin,
    via: via || "",
    status: "active",
    disclaimer: DISCLAIMER,
    driver: driverName,
    driverId,
    busId: busNumber,
    assignedBusId: busId,
    totalStops: stops.length,
    stops: Object.fromEntries(stops.map((s) => [s.id, s])),
    landmarks,
  }
}

export function buildVadodaraDemoDataset() {
  const routesList = [
    corridor({
      id: "route-1",
      number: "C-01",
      origin: "Alkapuri",
      destination: "KPGU University Campus",
      via: "Fatehgunj, Sayajigunj",
      driverName: "Amit Patel",
      busNumber: "GJ-06-AB-1001",
      driverId: "driver-01",
      busId: "bus-01",
      stops: [
        stop("Alkapuri Circle", 22.312131, 73.1723, 0),
        stop("Alkapuri", 22.32, 73.179992, 1),
        stop("Fatehgunj", 22.33071, 73.184481, 2),
        stop("Sayajigunj", 22.32162, 73.195111, 3),
        stop("Karelibaug", 22.335084, 73.199413, 4),
      ],
    }),
    corridor({
      id: "route-2",
      number: "C-02",
      origin: "Vadodara Railway Station",
      destination: "Sama",
      via: "Sayajigunj",
      driverName: "Rajesh Shah",
      busNumber: "GJ-06-AB-1002",
      driverId: "driver-02",
      busId: "bus-02",
      stops: [
        stop("Vadodara Railway Station", 22.3107, 73.181, 0),
        stop("Sayajigunj", 22.3072, 73.189, 1),
        stop("MS University Gate", 22.3204, 73.1858, 2),
        stop("Fatehgunj Cross Roads", 22.3235, 73.1865, 3),
        stop("Nizampura", 22.335, 73.175, 4),
        stop("Sama Savli Road", 22.34, 73.205, 5),
        stop("Sama Lake Area", 22.3435, 73.211, 6),
      ],
    }),
    corridor({
      id: "route-3",
      number: "C-03",
      origin: "Vadodara Railway Station",
      destination: "Waghodia Road",
      via: "Mandvi, Panigate",
      driverName: "Vikram Mehta",
      busNumber: "GJ-06-AB-1003",
      driverId: "driver-03",
      busId: "bus-03",
      stops: [
        stop("Vadodara Railway Station", 22.3107, 73.181, 0),
        stop("Nyay Mandir", 22.2975, 73.1955, 1),
        stop("Mandvi", 22.298, 73.206, 2),
        stop("Panigate", 22.3, 73.21, 3),
        stop("Bapod Jakat Naka", 22.304, 73.218, 4),
        stop("Waghodia Road", 22.305, 73.226, 5),
        stop("Waghodia Crossing", 22.3065, 73.238, 6),
      ],
    }),
    corridor({
      id: "route-4",
      number: "C-04",
      origin: "Fatehgunj",
      destination: "Makarpura",
      via: "Station, Lalbaug",
      driverName: "Suresh Joshi",
      busNumber: "GJ-06-AB-1004",
      driverId: "driver-04",
      busId: "bus-04",
      stops: [
        stop("Fatehgunj", 22.3235, 73.1865, 0),
        stop("Kamatibaug", 22.317, 73.188, 1),
        stop("Vadodara Railway Station", 22.3107, 73.181, 2),
        stop("Jail Road", 22.292, 73.188, 3),
        stop("Lalbaug", 22.28, 73.185, 4),
        stop("Manjalpur", 22.2725, 73.1958, 5),
        stop("Makarpura GIDC", 22.255, 73.195, 6),
        stop("Makarpura Depot Area", 22.248, 73.198, 7),
      ],
    }),
    corridor({
      id: "route-5",
      number: "C-05",
      origin: "Akota",
      destination: "Vasna",
      via: "Old Padra Road",
      driverName: "Karan Desai",
      busNumber: "GJ-06-AB-1005",
      driverId: "driver-05",
      busId: "bus-05",
      stops: [
        stop("Akota Garden", 22.293, 73.168, 0),
        stop("Akota", 22.29, 73.165, 1),
        stop("Old Padra Road", 22.3, 73.155, 2),
        stop("Ellora Park", 22.305, 73.152, 3),
        stop("Tandalja", 22.285, 73.145, 4),
        stop("Vasna", 22.29, 73.16, 5),
        stop("Vasna Bhayli Road", 22.286, 73.148, 6),
      ],
    }),
    corridor({
      id: "route-6",
      number: "C-06",
      origin: "Gotri",
      destination: "Manjalpur",
      via: "Vasna",
      driverName: "Nirav Trivedi",
      busNumber: "GJ-06-AB-1006",
      driverId: "driver-06",
      busId: "bus-06",
      stops: [
        stop("Gotri Road", 22.2998, 73.1279, 0),
        stop("Sevasi Road Junction", 22.297, 73.135, 1),
        stop("Vasna", 22.29, 73.16, 2),
        stop("Akota", 22.29, 73.165, 3),
        stop("Atladara", 22.27, 73.155, 4),
        stop("Manjalpur", 22.2725, 73.1958, 5),
      ],
    }),
    corridor({
      id: "route-7",
      number: "C-07",
      origin: "Harni",
      destination: "Nizampura",
      via: "Sama",
      driverName: "Meet Bhatt",
      busNumber: "GJ-06-AB-1007",
      driverId: "driver-07",
      busId: "bus-07",
      stops: [
        stop("Harni Warasia Ring Road", 22.328, 73.236, 0),
        stop("Harni", 22.33, 73.23, 1),
        stop("Sama", 22.34, 73.205, 2),
        stop("Karelibaug", 22.328, 73.2, 3),
        stop("Nizampura", 22.335, 73.175, 4),
        stop("Chhani Jakat Naka", 22.348, 73.168, 5),
      ],
    }),
    corridor({
      id: "route-8",
      number: "C-08",
      origin: "Chhani",
      destination: "Vadodara Railway Station",
      via: "Nizampura, Fatehgunj",
      driverName: "Jay Raval",
      busNumber: "GJ-06-AB-1008",
      driverId: "driver-08",
      busId: "bus-08",
      stops: [
        stop("Chhani", 22.355, 73.165, 0),
        stop("Sama Savli Road Junction", 22.345, 73.172, 1),
        stop("Nizampura", 22.335, 73.175, 2),
        stop("Fatehgunj", 22.3235, 73.1865, 3),
        stop("Sayajigunj", 22.3072, 73.189, 4),
        stop("Vadodara Railway Station", 22.3107, 73.181, 5),
      ],
    }),
    corridor({
      id: "route-9",
      number: "C-09",
      origin: "Danteshwar",
      destination: "Vadodara Railway Station",
      via: "Panigate",
      driverName: "Parth Parmar",
      busNumber: "GJ-06-AB-1009",
      driverId: "driver-09",
      busId: "bus-09",
      stops: [
        stop("Danteshwar", 22.285, 73.215, 0),
        stop("Makarpura Road Crossing", 22.29, 73.208, 1),
        stop("Panigate", 22.3, 73.21, 2),
        stop("Mandvi", 22.298, 73.206, 3),
        stop("Nyay Mandir", 22.2975, 73.1955, 4),
        stop("Vadodara Railway Station", 22.3107, 73.181, 5),
      ],
    }),
    corridor({
      id: "route-10",
      number: "C-10",
      origin: "Bhayli",
      destination: "Alkapuri",
      via: "Gotri",
      driverName: "Yash Solanki",
      busNumber: "GJ-06-AB-1010",
      driverId: "driver-10",
      busId: "bus-10",
      stops: [
        stop("Bhayli", 22.28, 73.11, 0),
        stop("Bhayli Sevasi Road", 22.288, 73.118, 1),
        stop("Gotri", 22.2998, 73.1279, 2),
        stop("Race Course", 22.31, 73.16, 3),
        stop("Alkapuri", 22.314, 73.168, 4),
        stop("RC Dutt Road", 22.312, 73.173, 5),
      ],
    }),
    corridor({
      id: "route-11",
      number: "C-11",
      origin: "Sindhrot",
      destination: "Race Course",
      via: "Gotri",
      driverName: "Het Chauhan",
      busNumber: "GJ-06-AB-1011",
      driverId: "driver-11",
      busId: "bus-11",
      stops: [
        stop("Sindhrot", 22.32, 73.09, 0),
        stop("Sindhrot Road", 22.315, 73.105, 1),
        stop("Gotri", 22.2998, 73.1279, 2),
        stop("Gotri Sevasi Junction", 22.302, 73.14, 3),
        stop("Vasna-Gotri Road", 22.3, 73.148, 4),
        stop("Race Course", 22.31, 73.16, 5),
      ],
    }),
    corridor({
      id: "route-12",
      number: "C-12",
      origin: "Ranoli",
      destination: "Fatehgunj",
      via: "Chhani",
      driverName: "Om Dave",
      busNumber: "GJ-06-AB-1012",
      driverId: "driver-12",
      busId: "bus-12",
      stops: [
        stop("Ranoli", 22.38, 73.13, 0),
        stop("Ranoli GIDC Approach", 22.372, 73.142, 1),
        stop("Chhani", 22.355, 73.165, 2),
        stop("Nizampura", 22.335, 73.175, 3),
        stop("Sama", 22.34, 73.205, 4),
        stop("Fatehgunj", 22.3235, 73.1865, 5),
      ],
    }),
    corridor({
      id: "route-13",
      number: "C-13",
      origin: "Nandesari",
      destination: "Vadodara Railway Station",
      via: "Ranoli, Chhani",
      driverName: "Dhruv Vyas",
      busNumber: "GJ-06-AB-1013",
      driverId: "driver-13",
      busId: "bus-13",
      stops: [
        stop("Nandesari", 22.41, 73.1, 0),
        stop("Nandesari GIDC", 22.402, 73.108, 1),
        stop("Ranoli", 22.38, 73.13, 2),
        stop("Chhani", 22.355, 73.165, 3),
        stop("Nizampura", 22.335, 73.175, 4),
        stop("Fatehgunj", 22.3235, 73.1865, 5),
        stop("Vadodara Railway Station", 22.3107, 73.181, 6),
      ],
    }),
    corridor({
      id: "route-14",
      number: "C-14",
      origin: "Savli",
      destination: "Manjusar GIDC",
      via: "Savli-Manjusar industrial belt",
      driverName: "Rudra Pandya",
      busNumber: "GJ-06-AB-1014",
      driverId: "driver-14",
      busId: "bus-14",
      stops: [
        stop("Savli", 22.56, 73.22, 0),
        stop("Savli Market", 22.548, 73.228, 1),
        stop("Manjusar Approach", 22.47, 73.24, 2),
        stop("Manjusar GIDC", 22.43, 73.25, 3),
        stop("Manjusar Industrial Gate", 22.425, 73.255, 4),
        stop("Sama Savli Road North", 22.38, 73.23, 5),
      ],
    }),
    corridor({
      id: "route-15",
      number: "C-15",
      origin: "Ajwa",
      destination: "Vadodara Railway Station",
      via: "Harni",
      driverName: "Smit Amin",
      busNumber: "GJ-06-AB-1015",
      driverId: "driver-15",
      busId: "bus-15",
      stops: [
        stop("Ajwa", 22.36, 73.36, 0),
        stop("Ajwa Road", 22.348, 73.32, 1),
        stop("Harni", 22.33, 73.23, 2),
        stop("Sama", 22.34, 73.205, 3),
        stop("Karelibaug", 22.328, 73.2, 4),
        stop("Sayajigunj", 22.3072, 73.189, 5),
        stop("Vadodara Railway Station", 22.3107, 73.181, 6),
      ],
    }),
    corridor({
      id: "route-16",
      number: "C-16",
      origin: "Padra",
      destination: "Vadodara Railway Station",
      via: "Atladara",
      driverName: "Arjun Rana",
      busNumber: "GJ-06-AB-1016",
      driverId: "driver-16",
      busId: "bus-16",
      stops: [
        stop("Padra", 22.24, 73.085, 0),
        stop("Padra Bypass", 22.248, 73.11, 1),
        stop("Atladara", 22.27, 73.155, 2),
        stop("Vasna", 22.29, 73.16, 3),
        stop("Akota", 22.29, 73.165, 4),
        stop("Alkapuri", 22.314, 73.168, 5),
        stop("Vadodara Railway Station", 22.3107, 73.181, 6),
      ],
    }),
    corridor({
      id: "route-17",
      number: "C-17",
      origin: "Por GIDC",
      destination: "Manjalpur",
      via: "Makarpura",
      driverName: "Kabir Patel",
      busNumber: "GJ-06-AB-1017",
      driverId: "driver-17",
      busId: "bus-17",
      stops: [
        stop("Por GIDC", 22.23, 73.16, 0),
        stop("Por Industrial Area", 22.236, 73.17, 1),
        stop("Makarpura GIDC", 22.255, 73.195, 2),
        stop("Makarpura", 22.25, 73.195, 3),
        stop("Manjalpur", 22.2725, 73.1958, 4),
        stop("Lalbaug", 22.28, 73.185, 5),
      ],
    }),
    corridor({
      id: "route-18",
      number: "C-18",
      origin: "Karelibaug",
      destination: "Waghodia",
      via: "Harni",
      driverName: "Ishaan Shah",
      busNumber: "GJ-06-AB-1018",
      driverId: "driver-18",
      busId: "bus-18",
      stops: [
        stop("Karelibaug", 22.328, 73.2, 0),
        stop("Sama", 22.34, 73.205, 1),
        stop("Harni", 22.33, 73.23, 2),
        stop("Waghodia Road", 22.305, 73.226, 3),
        stop("Waghodia", 22.3, 73.25, 4),
        stop("Waghodia Industrial Approach", 22.298, 73.265, 5),
      ],
    }),
  ]

  const routes = Object.fromEntries(routesList.map((r) => [r.id, r]))
  const routeIds = routesList.map((r) => r.id)

  const drivers = {}
  const buses = {}
  const assignments = {}
  const users = {}
  const liveLocations = {}
  const live_locations = {}

  const DRIVER_COUNT = 22
  const BUS_COUNT = 45
  const ASSIGNMENT_COUNT = 36
  const ACTIVE_BUS_COUNT = 20

  for (let i = 1; i <= DRIVER_COUNT; i++) {
    const id = `driver-${pad(i)}`
    const route = routesList[(i - 1) % routesList.length]
    const busId = `bus-${pad(i)}`
    const name = i <= 18 ? route.driver : personName(80 + i)
    drivers[id] = {
      id,
      name,
      email: `${id.replace("-", "")}.demo@bustracker.app`,
      phone: phone(200 + i),
      assignedBusId: busId,
      assignedRouteId: route.id,
      status: i <= 20 ? "active" : "standby",
    }
  }

  for (let i = 1; i <= BUS_COUNT; i++) {
    const id = `bus-${pad(i)}`
    const route = routesList[(i - 1) % routesList.length]
    const driverId = i <= DRIVER_COUNT ? `driver-${pad(i)}` : `driver-${pad(((i - 1) % DRIVER_COUNT) + 1)}`
    const status = i <= ACTIVE_BUS_COUNT ? "active" : i <= 40 ? "idle" : "maintenance"
    buses[id] = {
      id,
      busNumber: `GJ-06-AB-${1000 + i}`,
      registrationNumber: `GJ06AB${1000 + i}`,
      routeId: route.id,
      driverId,
      status,
      capacity: i % 3 === 0 ? 50 : 42,
    }
  }

  for (let i = 1; i <= ASSIGNMENT_COUNT; i++) {
    const id = `assignment-${pad(i)}`
    const busId = `bus-${pad(i)}`
    const bus = buses[busId]
    const driverId = bus.driverId
    assignments[id] = {
      id,
      busId,
      driverId,
      routeId: bus.routeId,
      status: i <= ACTIVE_BUS_COUNT ? "active" : "scheduled",
      shift: i % 2 === 0 ? "evening" : "morning",
    }
  }

  for (let i = 1; i <= 52; i++) {
    const id = `student-${pad(i)}`
    const routeId = routeIds[(i - 1) % routeIds.length]
    users[id] = {
      name: personName(i),
      email: `student${pad(i)}.demo@bustracker.app`,
      role: "student",
      status: "active",
      phone: phone(i),
      assignedBusId: `bus-${pad(((i - 1) % ACTIVE_BUS_COUNT) + 1)}`,
      assignedRouteId: routeId,
      createdAt: Date.UTC(2026, 0, 1) + i * 86400000,
    }
  }

  for (let i = 1; i <= 16; i++) {
    const id = `staff-${pad(i)}`
    users[id] = {
      name: personName(40 + i),
      email: `staff${pad(i)}.demo@bustracker.app`,
      role: "staff",
      status: "active",
      phone: phone(100 + i),
      assignedBusId: "",
      assignedRouteId: routeIds[(i - 1) % routeIds.length],
      createdAt: Date.UTC(2026, 1, 1) + i * 86400000,
    }
  }

  for (let i = 1; i <= DRIVER_COUNT; i++) {
    const id = `driver-${pad(i)}`
    const driver = drivers[id]
    users[id] = {
      name: driver.name,
      email: driver.email,
      role: "driver",
      status: driver.status,
      phone: driver.phone,
      assignedBusId: driver.assignedBusId,
      assignedRouteId: driver.assignedRouteId,
      createdAt: Date.UTC(2026, 2, 1) + i * 86400000,
    }
  }

  const admins = [
    { id: "admin-01", name: "Admin One", email: "admin01.demo@bustracker.app" },
    { id: "admin-02", name: "Admin Two", email: "admin02.demo@bustracker.app" },
    { id: "admin-03", name: "Admin Three", email: "admin03.demo@bustracker.app" },
  ]
  admins.forEach((admin, index) => {
    users[admin.id] = {
      name: admin.name,
      email: admin.email,
      role: "admin",
      status: "active",
      phone: phone(300 + index),
      assignedBusId: "",
      assignedRouteId: "",
      createdAt: Date.UTC(2026, 3, 1) + index * 86400000,
    }
  })

  for (let i = 1; i <= ACTIVE_BUS_COUNT; i++) {
    const busId = `bus-${pad(i)}`
    const bus = buses[busId]
    const route = routes[bus.routeId]
    const landmark = route.landmarks[(i - 1) % route.landmarks.length]
    const timestamp = Date.UTC(2026, 8, 21, 4, 30) + i * 1000
    liveLocations[busId] = {
      latitude: landmark.lat,
      longitude: landmark.lng,
      speed: 18 + (i % 12),
      heading: (i * 18) % 360,
      accuracy: 8,
      timestamp,
      routeId: bus.routeId,
      driverId: bus.driverId,
      status: "active",
    }
    live_locations[bus.routeId] = {
      lat: landmark.lat,
      lng: landmark.lng,
      timestamp,
      routeId: bus.routeId,
      busId,
      driverId: bus.driverId,
      simulated: true,
    }
  }

  const counts = {
    users: Object.keys(users).length,
    students: 52,
    staff: 16,
    drivers: DRIVER_COUNT,
    admins: 3,
    routes: Object.keys(routes).length,
    stops: routesList.reduce((sum, r) => sum + r.landmarks.length, 0),
    buses: Object.keys(buses).length,
    assignments: Object.keys(assignments).length,
    activeBuses: ACTIVE_BUS_COUNT,
    liveLocations: Object.keys(liveLocations).length,
  }

  return {
    metadata: {
      dataset: "vadodara-demo-corridors",
      disclaimer: DISCLAIMER,
      version: 1,
      generatedAt: Date.UTC(2026, 8, 21),
      counts,
    },
    users,
    routes,
    buses,
    drivers,
    assignments,
    liveLocations,
    live_locations,
    demoAccounts: {
      student: { email: "student.demo@bustracker.app", role: "student" },
      staff: { email: "staff.demo@bustracker.app", role: "staff" },
      driver: { email: "driver.demo@bustracker.app", role: "driver", assignedRouteId: "route-1", assignedBusId: "bus-01" },
      admin: { email: "admin.demo@bustracker.app", role: "admin" },
      simulator: { email: "driver_simulator@bus.com", role: "driver", assignedRouteId: "route-1", assignedBusId: "bus-01" },
    },
  }
}

export const vadodaraDemoDataset = buildVadodaraDemoDataset()

export const fallbackRoutes = Object.values(vadodaraDemoDataset.routes)
export const fallbackBuses = Object.values(vadodaraDemoDataset.buses)
export const fallbackDrivers = Object.values(vadodaraDemoDataset.drivers)
export const fallbackAssignments = Object.values(vadodaraDemoDataset.assignments)

