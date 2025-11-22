const express = require('express');
const router = express.Router();
const { db } = require('../firebaseService');
const { recommendStations } = require('../utils/recommend');

router.get('/recommend', async (req,res)=>{
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);

  if(!lat || !lng) return res.json({ error: 'lat,lng required' });

  const stations = (await db.ref('/stations').once('value')).val() || {};
  const predictions = (await db.ref('/predictions').once('value')).val() || {};

  for(const id in stations){
    const p = predictions[id] || {};
    stations[id].faultProb = p.faultProb || 0;
    stations[id].availProb = p.availProb || (stations[id].status === 'free' ? 0.9 : 0.3);
    stations[id].predictedTariff = p.predictedTariff || stations[id].baseTariff;
  }

  const ranked = recommendStations({ userLat:lat, userLng:lng, stationsObj:stations });
  res.json({ results: ranked });
});

module.exports = router;
