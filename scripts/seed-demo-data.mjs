// =============================================
// PHASE 1: Seed Firebase RTDB with Vadodara demo data
// =============================================
// Usage:
//   npm run seed
// Admin SDK is used when server/serviceAccountKey.json exists.
// Otherwise a JSON file is written for Firebase Console import.
// Demo Auth accounts are created only when Admin SDK is available.
// =============================================

import { existsSync, mkdirSync, writeFileSync, readFileSync } from "fs"
import { dirname, join } from "path"
import { fileURLToPath } from "url"
import { buildVadodaraDemoDataset } from "../src/data/vadodaraDataset.js"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = join(__dirname, "..")
const seedDir = join(rootDir, "data", "seed")
const seedPath = join(seedDir, "rtdb-demo.json")
const keyPath = join(rootDir, "server", "serviceAccountKey.json")
const DATABASE_URL = "https://bus-tracker-a375c-default-rtdb.firebaseio.com"

const DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD || "DemoPass123!"

const dataset = buildVadodaraDemoDataset()

function payloadWithoutSecrets() {
  const { demoAccounts, ...rest } = dataset
  return rest
}

function writeLocalSeedFile() {
  mkdirSync(seedDir, { recursive: true })
  writeFileSync(seedPath, JSON.stringify(payloadWithoutSecrets(), null, 2))
  console.log(`📦  Wrote local seed file: ${seedPath}`)
  console.log("   Counts:", dataset.metadata.counts)
}

async function seedWithAdmin() {
  const admin = (await import("firebase-admin")).default
  const serviceAccount = JSON.parse(readFileSync(keyPath, "utf8"))
  const certCred = admin.credential.cert(serviceAccount)
  try {
    await certCred.getAccessToken()
  } catch (tokenErr) {
    console.warn("⚠️  Service account credential validation failed:", tokenErr.message)
    console.log("   (If your key was revoked, generate a new private key in Firebase Console)")
    console.log("   You can import data/seed/rtdb-demo.json in Firebase Console → Realtime Database.")
    return
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: certCred,
      databaseURL: DATABASE_URL,
    })
  }
  const db = admin.database()
  const body = payloadWithoutSecrets()

  const existingUsers = (await db.ref("users").once("value")).val() || {}
  const mergedUsers = { ...body.users }
  for (const [uid, profile] of Object.entries(existingUsers)) {
    const isSynthetic =
      uid.startsWith("student-") ||
      uid.startsWith("staff-") ||
      uid.startsWith("driver-") ||
      uid.startsWith("admin-")
    if (!isSynthetic) {
      mergedUsers[uid] = profile
    }
  }

  await db.ref("metadata").set(body.metadata)
  await db.ref("routes").set(body.routes)
  await db.ref("buses").set(body.buses)
  await db.ref("drivers").set(body.drivers)
  await db.ref("assignments").set(body.assignments)
  await db.ref("liveLocations").set(body.liveLocations)
  await db.ref("live_locations").set(body.live_locations)
  await db.ref("users").set(mergedUsers)

  console.log("✅  Operational data written to Firebase Realtime Database.")

  const demoSpecs = [
    {
      email: "student.demo@bustracker.app",
      password: DEMO_PASSWORD,
      profile: {
        name: "Demo Student",
        email: "student.demo@bustracker.app",
        role: "student",
        status: "active",
        phone: "9800010001",
        assignedBusId: "bus-01",
        assignedRouteId: "route-1",
      },
    },
    {
      email: "staff.demo@bustracker.app",
      password: DEMO_PASSWORD,
      profile: {
        name: "Demo Staff",
        email: "staff.demo@bustracker.app",
        role: "staff",
        status: "active",
        phone: "9800010002",
        assignedBusId: "",
        assignedRouteId: "route-3",
      },
    },
    {
      email: "driver.demo@bustracker.app",
      password: DEMO_PASSWORD,
      profile: {
        name: "Amit Patel",
        email: "driver.demo@bustracker.app",
        role: "driver",
        status: "active",
        phone: "9800010003",
        assignedBusId: "bus-01",
        assignedRouteId: "route-1",
      },
    },
    {
      email: "admin.demo@bustracker.app",
      password: DEMO_PASSWORD,
      profile: {
        name: "Demo Admin",
        email: "admin.demo@bustracker.app",
        role: "admin",
        status: "active",
        phone: "9800010004",
        assignedBusId: "",
        assignedRouteId: "",
      },
    },
    {
      email: "driver_simulator@bus.com",
      password: process.env.SIMULATOR_DRIVER_PASSWORD || "DriverSim123!",
      profile: {
        name: "Simulator Driver",
        email: "driver_simulator@bus.com",
        role: "driver",
        status: "active",
        phone: "9800010005",
        assignedBusId: "bus-01",
        assignedRouteId: "route-1",
      },
    },
  ]

  for (const spec of demoSpecs) {
    let uid = null
    try {
      const created = await admin.auth().createUser({
        email: spec.email,
        password: spec.password,
        displayName: spec.profile.name,
      })
      uid = created.uid
      console.log(`👤  Created Auth user ${spec.email}`)
    } catch (err) {
      if (err.code === "auth/email-already-exists") {
        const existing = await admin.auth().getUserByEmail(spec.email)
        uid = existing.uid
        console.log(`👤  Auth user already exists ${spec.email}`)
      } else {
        console.warn(`⚠️  Could not create ${spec.email}:`, err.message)
      }
    }
    if (uid) {
      await db.ref(`users/${uid}`).set({
        ...spec.profile,
        createdAt: Date.now(),
      })
    }
  }

  console.log("🔑  Demo login password (Auth accounts):", DEMO_PASSWORD)
  console.log("    student.demo@bustracker.app  role=student")
  console.log("    staff.demo@bustracker.app    role=staff")
  console.log("    driver.demo@bustracker.app   role=driver")
  console.log("    admin.demo@bustracker.app    role=admin")
}

async function main() {
  writeLocalSeedFile()

  if (!existsSync(keyPath)) {
    console.log("ℹ️  No server/serviceAccountKey.json found.")
    console.log("   Import data/seed/rtdb-demo.json in Firebase Console → Realtime Database.")
    console.log("   Create demo Auth users manually, then write users/{uid} with the matching role.")
    return
  }

  await seedWithAdmin()
}

main().catch((err) => {
  console.error("Seed failed:", err)
  process.exit(1)
})
