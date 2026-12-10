// =============================================
// ROLE CONSTANTS AND ACCESS HELPERS
// =============================================
// Authoritative roles live in Firebase: users/{uid}/role
// Legacy role "user" is treated as "student".

export const ROLES = {
  USER: "user",
  STUDENT: "user",
  STAFF: "staff",
  DRIVER: "driver",
  ADMIN: "admin",
  LEGACY_USER: "user",
}

export const VALID_ROLES = [
  ROLES.USER,
  ROLES.DRIVER,
  ROLES.ADMIN,
  ROLES.STAFF,
  "student",
]

export function normalizeRole(role) {
  if (!role) return ROLES.USER
  const r = String(role).toLowerCase().trim()
  if (r === "student" || r === "user" || r === "legacy_user") return ROLES.USER
  if (r === "driver") return ROLES.DRIVER
  if (r === "admin") return ROLES.ADMIN
  if (r === "staff") return ROLES.STAFF
  return r
}

export function canAccessDriverDashboard(role) {
  const r = normalizeRole(role)
  return r === ROLES.DRIVER || r === ROLES.ADMIN
}

export function canViewRoutes(role) {
  const r = normalizeRole(role)
  return (
    r === ROLES.STUDENT ||
    r === ROLES.STAFF ||
    r === ROLES.DRIVER ||
    r === ROLES.ADMIN
  )
}

export function canViewBuses(role) {
  const r = normalizeRole(role)
  return (
    r === ROLES.STUDENT ||
    r === ROLES.STAFF ||
    r === ROLES.DRIVER ||
    r === ROLES.ADMIN
  )
}

export function canViewLiveTracking(role) {
  const r = normalizeRole(role)
  return (
    r === ROLES.STUDENT ||
    r === ROLES.STAFF ||
    r === ROLES.DRIVER ||
    r === ROLES.ADMIN
  )
}

export function canViewOperationalData(role) {
  const r = normalizeRole(role)
  return r === ROLES.STAFF || r === ROLES.ADMIN
}

export function canManageFleet(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canManageUsers(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canManageBuses(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canManageDrivers(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canManageRoutes(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canManageAssignments(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function canAccessAllOperationalData(role) {
  return normalizeRole(role) === ROLES.ADMIN
}

export function roleLabel(role) {
  switch (normalizeRole(role)) {
    case ROLES.STAFF:
      return "Staff"
    case ROLES.DRIVER:
      return "Driver"
    case ROLES.ADMIN:
      return "Admin"
    case ROLES.USER:
    default:
      return "User"
  }
}

