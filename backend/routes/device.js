// routes/device.js (FINAL FIXED VERSION)
const express = require("express");
const router = express.Router();
const axios = require("axios");
const firebase = require("../firebaseService");   // <--- FIXED PATH
require("dotenv").config();

router.post("/updateTelemetry", async (req, res) => {
    try {
        const key = req.headers["x-device-key"];
        if (key !== process.env.DEVICE_KEY) {
            return res.status(403).json({ error: "Invalid device key" });
        }

        const { stationId, temp, current, smoke, voltage, distance, energy } = req.body;

        // Save raw data
        await firebase.saveRawSensor(stationId, {
            temp,
            current,
            smoke,
            voltage,
            distance,
            energy
        });

        // Update the station entry in Firebase
        await firebase.updateStation(stationId, {
            temp,
            current,
            smoke,
            voltage,
            distance,
            energy,
            lastSeen: Date.now()
        });

        // ML fault prediction
        const mlResp = await axios.post(
            `${process.env.ML_URL}/predict/maintenance`,
            { temp, current, smoke }
        );

        const faultProb = mlResp.data.prob;

        // Save prediction
        await firebase.updatePrediction(stationId, { faultProb });

        return res.json({ ok: true, faultProb });

    } catch (err) {
        console.error("Telemetry error:", err);
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
