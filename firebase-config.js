/**
 * PulseCare Firebase Configuration
 *
 * To enable live cloud sync and Firebase Authentication across all Community Service Directors:
 * 1. Create a Firebase project at https://console.firebase.google.com
 * 2. Enable Cloud Firestore and Authentication (Google + Email/Password)
 * 3. Deploy firestore.rules from this folder
 * 4. Replace the placeholder strings below with your Firebase Web App config
 *    (or connect directly inside the "Import & Sync" tab in the UI).
 */
export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBywOQ4UJP8RH-za4w8KFjJG7aRdapscCY",
  authDomain: "pulsecare-blood-network.firebaseapp.com",
  projectId: "pulsecare-blood-network",
  storageBucket: "pulsecare-blood-network.firebasestorage.app",
  messagingSenderId: "799010389347",
  appId: "1:799010389347:web:6613183aba6c076fbba756",
  measurementId: "G-DK5NVV3HTX"
};

export const COLLECTION_NAME = "blood_volunteers";
export const DIRECTORS_COLLECTION = "director_users";
export const ACCESS_LOGS_COLLECTION = "access_logs";
export const PUBLIC_STATS_COLLECTION = "public_stats";
export const PUBLIC_STATS_DOC = "summary";
export const RUNTIME_FIREBASE_KEY = "pulsecare_firebase_cfg_v1";

export function isValidFirebaseConfig(cfg) {
  if (!cfg || typeof cfg !== "object") return false;
  if (!cfg.apiKey || !cfg.projectId) return false;
  return (
    !String(cfg.apiKey).startsWith("YOUR_") &&
    !String(cfg.projectId).startsWith("YOUR_")
  );
}

export function getActiveFirebaseConfig() {
  try {
    const raw = localStorage.getItem(RUNTIME_FIREBASE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (isValidFirebaseConfig(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read issues
  }
  return isValidFirebaseConfig(FIREBASE_CONFIG) ? FIREBASE_CONFIG : null;
}
