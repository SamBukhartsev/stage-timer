// Copy to firebase-config.js for local testing (that file is git-ignored).
// On Netlify it is generated at deploy time from environment variables by scripts/write-firebase-config.mjs.
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.firebasestorage.app",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000",
};
