// Writes firebase-config.js from environment variables at deploy time, so the key is never stored in git.
// Netlify: Site configuration → Environment variables → FIREBASE_API_KEY, FIREBASE_AUTH_DOMAIN, FIREBASE_PROJECT_ID,
// FIREBASE_STORAGE_BUCKET, FIREBASE_MESSAGING_SENDER_ID, FIREBASE_APP_ID.
import { writeFileSync } from 'node:fs';
const e = process.env;
const cfg = {
  apiKey: e.FIREBASE_API_KEY, authDomain: e.FIREBASE_AUTH_DOMAIN, projectId: e.FIREBASE_PROJECT_ID,
  storageBucket: e.FIREBASE_STORAGE_BUCKET, messagingSenderId: e.FIREBASE_MESSAGING_SENDER_ID, appId: e.FIREBASE_APP_ID,
};
const missing = Object.entries(cfg).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) { console.error('Missing Firebase settings: ' + missing.join(', ')); process.exit(1); }
writeFileSync('firebase-config.js', 'export const firebaseConfig = ' + JSON.stringify(cfg, null, 2) + ';\n');
console.log('firebase-config.js written for project ' + cfg.projectId);
