// firebaseService.js
const admin = require("firebase-admin");
const path = require("path");
require("dotenv").config();

// Path to your service account key
const serviceAccountPath = path.join(__dirname, "serviceAccountKey.json");

let firebaseEnabled = true;

try {
  admin.initializeApp({
    credential: admin.credential.cert(require(serviceAccountPath)),
    databaseURL: process.env.FIREBASE_DB_URL || ""
  });

  console.log("Firebase Admin initialized.");
} catch (err) {
  console.log("Firebase admin NOT initialized:", err.message);
  firebaseEnabled = false;
}

// Firestore reference
const db = firebaseEnabled ? admin.firestore() : null;

module.exports = {
  // Write any collection + document
  async write(collection, doc, data) {
    if (!firebaseEnabled) return;

    try {
      await db.collection(collection).doc(doc).set(data, { merge: true });
      console.log(`Firebase → Updated ${collection}/${doc}`);
    } catch (err) {
      console.error("Firebase write error:", err.message);
    }
  },

  // Read a document
  async read(collection, doc) {
    if (!firebaseEnabled) return null;

    try {
      const snapshot = await db.collection(collection).doc(doc).get();
      return snapshot.exists ? snapshot.data() : null;
    } catch (err) {
      console.error("Firebase read error:", err.message);
      return null;
    }
  },

  // Push data with auto-ID
  async push(collection, data) {
    if (!firebaseEnabled) return;

    try {
      await db.collection(collection).add(data);
      console.log(`Firebase → Added to ${collection}`);
    } catch (err) {
      console.error("Firebase push error:", err.message);
    }
  }
};