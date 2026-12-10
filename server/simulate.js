// =============================================
// LOCATION SIMULATOR — Alkapuri–Karelibaug Corridor (route-1)
// Road-snapped via OSRM public API
// =============================================
// HOW TO RUN:
//   npm run simulate
//   or: node server/simulate.js
// =============================================
// Security:
//   Primary Mode: Firebase Admin SDK via server/serviceAccountKey.json
//   (Requires valid service account private key generated from Firebase Console)
//   Fallback Mode: Authenticates securely as driver via Firebase Auth
// =============================================

import admin from "firebase-admin"
import { createRequire } from "module"
import { existsSync, readFileSync } from "fs"
import { fileURLToPath } from "url"
import { dirname, join } from "path"

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const require = createRequire(import.meta.url)

const ROUTE_ID = "route-1"
const DATABASE_URL = "https://bus-tracker-a375c-default-rtdb.firebaseio.com"

// ── Decode Google Encoded Polyline ────────────────────────────────────────────
function decodePolyline(encoded) {
    const points = []
    let index = 0, lat = 0, lng = 0

    while (index < encoded.length) {
        let shift = 0, result = 0, byte
        do {
            byte = encoded.charCodeAt(index++) - 63
            result |= (byte & 0x1f) << shift
            shift += 5
        } while (byte >= 0x20)
        lat += (result & 1) ? ~(result >> 1) : result >> 1

        shift = 0; result = 0
        do {
            byte = encoded.charCodeAt(index++) - 63
            result |= (byte & 0x1f) << shift
            shift += 5
        } while (byte >= 0x20)
        lng += (result & 1) ? ~(result >> 1) : result >> 1

        points.push({ lat: lat / 1e5, lng: lng / 1e5 })
    }
    return points
}

const ENCODED_POLYLINE =
    "yydgC{mr}L?cE|Eb@rBeZxCiIGwJeAgCiDi@eDdDuS~BSu@aTcAk@jE{F?i@AdH@j@kEdCDR}OqBqD_@wLsx@d]uNrCt@e@yCgRxCfR|KuBf\\aNQyU{Kw]^kZvTUy@xKdCB|CfBoEZIkAHjAnE[}CgBeCCdAgKwPZaBv@yJ_BgC`BkLHsk@hZaD}S_GeQ`N}BzG?"

const roadPath = decodePolyline(ENCODED_POLYLINE)
console.log(`🗺️  Road path decoded: ${roadPath.length} road points loaded.`)

// ── Initialize Database Writer ────────────────────────────────────────────────
let writePosition = null

async function setupWriter() {
    const keyPath = join(__dirname, "serviceAccountKey.json")
    let useAdmin = false

    if (existsSync(keyPath)) {
        try {
            const serviceAccount = JSON.parse(readFileSync(keyPath, "utf8"))
            if (serviceAccount && serviceAccount.private_key) {
                const certCred = admin.credential.cert(serviceAccount)
                // Test if the certificate key is active on Google Cloud IAM
                await certCred.getAccessToken()

                admin.initializeApp({
                    credential: certCred,
                    databaseURL: DATABASE_URL,
                })
                const adminDb = admin.database()
                writePosition = async (pos, extra = {}) => {
                    const timestamp = Date.now()
                    const speed = extra.speed ?? 24
                    const heading = extra.heading ?? 0
                    const status = extra.status || "active"

                    await adminDb.ref(`live_locations/${ROUTE_ID}`).set({
                        lat: pos.lat,
                        lng: pos.lng,
                        timestamp,
                        routeId: ROUTE_ID,
                        busId: "bus-01",
                        driverId: "driver-01",
                        speed,
                        heading,
                        status,
                        simulated: true,
                    })
                    try {
                        await adminDb.ref("liveLocations/bus-01").set({
                            latitude: pos.lat,
                            longitude: pos.lng,
                            speed,
                            heading,
                            accuracy: 8,
                            timestamp,
                            routeId: ROUTE_ID,
                            driverId: "driver-01",
                            status,
                        })
                    } catch (err) {
                        console.warn("liveLocations write skipped:", err.message)
                    }
                }
                useAdmin = true
                console.log("🔐  Initialized via Firebase Admin SDK (server/serviceAccountKey.json).")
            }
        } catch (err) {
            console.warn("⚠️  Service account credential validation failed:", err.message)
            console.warn("   (If your service account key was revoked or replaced in Firebase Console, generate a fresh key at:")
            console.warn("    Firebase Console → Project Settings → Service Accounts → Generate new private key)")
        }
    }

    if (!useAdmin) {
        console.log("ℹ️  Using Driver Client Authentication mode for simulator...")
        const { initializeApp } = await import("firebase/app")
        const { getAuth, signInWithEmailAndPassword } = await import("firebase/auth")
        const { getDatabase, ref, set } = await import("firebase/database")

        const firebaseConfig = {
            apiKey: process.env.VITE_FIREBASE_API_KEY || "AIzaSyAioJGZ8GOOJnpKHKrzKu0sE_W9A0RGQbg",
            authDomain: "bus-tracker-a375c.firebaseapp.com",
            databaseURL: DATABASE_URL,
            projectId: "bus-tracker-a375c",
        }

        const clientApp = initializeApp(firebaseConfig)
        const clientAuth = getAuth(clientApp)
        const clientDb = getDatabase(clientApp)

        const driverEmail = process.env.SIMULATOR_DRIVER_EMAIL || "driver_simulator@bus.com"
        const driverPassword = process.env.SIMULATOR_DRIVER_PASSWORD || "DriverSim123!"

        try {
            await signInWithEmailAndPassword(clientAuth, driverEmail, driverPassword)
            console.log(`✅  Simulator successfully authenticated as authorized driver: ${driverEmail}`)
        } catch (authErr) {
            console.error("❌  Simulator driver authentication error:", authErr.message)
            console.error("   Please ensure driver@bus.com exists with role 'driver' in Realtime Database.")
            process.exit(1)
        }

        writePosition = async (pos, extra = {}) => {
            const timestamp = Date.now()
            const speed = extra.speed ?? 24
            const heading = extra.heading ?? 0
            const status = extra.status || "active"

            await set(ref(clientDb, `live_locations/${ROUTE_ID}`), {
                lat: pos.lat,
                lng: pos.lng,
                timestamp,
                routeId: ROUTE_ID,
                busId: "bus-01",
                driverId: "driver-01",
                speed,
                heading,
                status,
                simulated: true,
            })
            try {
                await set(ref(clientDb, "liveLocations/bus-01"), {
                    latitude: pos.lat,
                    longitude: pos.lng,
                    speed,
                    heading,
                    accuracy: 8,
                    timestamp,
                    routeId: ROUTE_ID,
                    driverId: "driver-01",
                    status,
                })
            } catch (err) {
                console.warn("liveLocations write skipped:", err.message)
            }
        }
    }

}

// ── Start Simulation ──────────────────────────────────────────────────────────
async function main() {
    await setupWriter()

    let currentStep = 0

    async function sendPosition() {
        const pos = roadPath[currentStep]
        const nextPos = roadPath[(currentStep + 1) % roadPath.length]
        let heading = 0
        if (nextPos) {
            const dLng = nextPos.lng - pos.lng
            const dLat = nextPos.lat - pos.lat
            heading = Math.round((Math.atan2(dLng, dLat) * 180) / Math.PI)
            if (heading < 0) heading += 360
        }

        try {
            await writePosition(pos, { speed: 24, heading, status: "active" })
            console.log(
                `[${new Date().toLocaleTimeString()}]` +
                ` Step ${String(currentStep + 1).padStart(3)}/${roadPath.length}` +
                ` | lat: ${pos.lat.toFixed(6)}, lng: ${pos.lng.toFixed(6)} | ${heading}°`
            )
        } catch (writeErr) {
            console.error(`❌ Write failed at step ${currentStep + 1}:`, writeErr.message)
        }

        currentStep = (currentStep + 1) % roadPath.length
        if (currentStep === 0) {
            console.log("\n🔄  Route complete — restarting...\n")
        }
    }

    console.log("🚌  Alkapuri–Karelibaug corridor simulator started (road-snapped).")
    console.log(`   Writing to: live_locations/${ROUTE_ID} and liveLocations/bus-01`)
    console.log("   Press Ctrl+C to stop.\n")

    await sendPosition()
    const interval = setInterval(sendPosition, 2000)

    process.on("SIGINT", async () => {
        clearInterval(interval)
        console.log("\n🛑  Stopping simulator and broadcasting offline state...")
        try {
            if (typeof writePosition === "function" && roadPath[currentStep]) {
                await writePosition(roadPath[currentStep], { speed: 0, status: "offline" })
            }
        } catch (_) {}
        console.log("🛑  Simulator stopped.")
        process.exit(0)
    })
}

main().catch((err) => {
    console.error("Fatal simulator error:", err)
    process.exit(1)
})
