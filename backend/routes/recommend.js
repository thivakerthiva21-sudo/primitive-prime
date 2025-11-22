// routes/recommend.js (FINAL FIXED VERSION)
const express = require("express");
const router = express.Router();
const axios = require("axios");
const db = require("../firebaseService").db; // FIXED PATH

// -----------------------------------------------
// 1. Weather score calculation
// -----------------------------------------------
async function getWeatherScore(lat, lon) {
  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${process.env.WEATHER_KEY}`;
    const r = await axios.get(url, { timeout: 3000 });

    const weather = r.data.weather && r.data.weather[0].main ? r.data.weather[0].main : "";
    const tempC = (r.data.main.temp || 273.15) - 273.15;

    // Weather weight
    if (/rain|thunderstorm/i.test(weather)) return 0.3;
    if (tempC >= 40) return 0.4;

    return 0.9;
  } catch (e) {
    return 0.7; // fallback
  }
}

// -----------------------------------------------
// 2. Simple distance-based score
// -----------------------------------------------
function getDistanceScore(lat1, lon1, lat2, lon2) {
  try {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const dist = R * c; // in KM

    if (dist > 5) return 0.3;
    if (dist > 2) return 0.6;
    return 0.9;
  } catch {
    return 0.5;
  }
}

// --------------------------------------------------
// 3. Main Recommend API
// --------------------------------------------------
router.get("/recommend", async (req, res) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);

    if (!lat || !lng)
      return res.status(400).json({ error: "lat & lng required" });

    // ------------------------------
    // Fetch stations from Firebase
    // ------------------------------
    const stationsSnap = await db.ref("/stations").once("value");
    const stations = stationsSnap.val() || {};

    // ------------------------------
    // Fetch ML predictions (fault & availability)
    // ------------------------------
    const predsSnap = await db.ref("/predictions").once("value");
    const predictions = predsSnap.val() || {};

    // ------------------------------
    // Build scoring list
    // ------------------------------
    let ranked = [];

    for (const id in stations) {
      const st = stations[id];
      const pred = predictions[id] || { faultProb: 1, availProb: 0 };

      const weatherScore = await getWeatherScore(st.lat, st.lng);
      const distScore = getDistanceScore(lat, lng, st.lat, st.lng);

      // ML Probabilities
      const availScore = 1 - pred.faultProb; // higher is better

      // Final weighted ranking
      const finalScore =
        0.4 * distScore + 0.3 * weatherScore + 0.3 * availScore;

      ranked.push({
        stationId: id,
        finalScore,
        weatherScore,
        distanceScore: distScore,
        faultProb: pred.faultProb,
        availProb: pred.availProb,
        info: st
      });
    }

    ranked.sort((a, b) => b.finalScore - a.finalScore);

    return res.json({
      status: "ok",
      best: ranked[0] || null,
      ranked
    });
  } catch (err) {
    console.error("Recommend error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

module.exports = router;
