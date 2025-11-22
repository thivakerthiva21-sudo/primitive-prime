// ----------------------------
// SmartCharge Backend Server
// ----------------------------
const express = require("express");
const cors = require("cors");
const path = require("path");
const admin = require("firebase-admin");
require("dotenv").config();

const app = express();
app.use(cors());
app.use(express.json());

// ----------------------------
// Firebase Initialization
// ----------------------------
try {
  const serviceAccount = require("./serviceAccountKey.json");

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
    databaseURL: process.env.FIREBASE_DB_URL
  });

  console.log("Firebase Admin initialized.");
} catch (err) {
  console.log("Firebase admin NOT initialized (missing serviceAccountKey.json or DB URL).");
}

// Firestore instance
const db = admin.firestore();

// ----------------------------
// ROUTES
// ----------------------------
const deviceRoutes = require("./routes/device");
const stationRoutes = require("./routes/stations");
const paymentRoutes = require("./routes/payments");
const recommendRoutes = require("./routes/recommend");

// bind routes
app.use("/device", deviceRoutes);
app.use("/stations", stationRoutes);
app.use("/payments", paymentRoutes);
app.use("/recommend", recommendRoutes);

// ----------------------------
// Sensor API (from ESP8266)
// ----------------------------
app.post("/sensor", async (req, res) => {
  try {
    const data = req.body;

    await db.collection("liveSensors").doc("station1").set(data, { merge: true });

    console.log("Sensor data updated:", data);

    return res.json({ success: true });
  } catch (e) {
    console.error("ERROR saving sensor data:", e);
    return res.status(500).json({ error: "Failed to save sensor data" });
  }
});

// ----------------------------
// ROOT ROUTE — for testing
// ----------------------------
app.get("/", (req, res) => {
  res.send("SmartCharge Backend Running ✔️");
});

// ----------------------------
// START SERVER
// ----------------------------
const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`SmartCharge backend running on port ${PORT}`);
});