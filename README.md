# Stage Timer

**Hosting:** Netlify (private repo). `firebase-config.js` is not in git — Netlify writes it at deploy time from environment variables (`scripts/write-firebase-config.mjs`). For local testing copy `firebase-config.example.js` to `firebase-config.js`.

Firebase project: `stage-timer-b3d30` (Google + Anonymous sign-in, Firestore in me-west1 / Tel Aviv).

Synced stage timers for events: an admin panel with a running order of timed slots, and countdown / count-up screens that open on any device and any browser.

- **No sign-in:** you get a working session right away (saved under an anonymous account in this browser).
- **Sign in with Google:** your sessions are listed on the start page (by name, or by creation date `YYYY-MM-DD`), and you can save a template for new sessions.
- **Sharing:** the admin link edits the same session from several devices; screen links show one or more timers.
- **Always on top:** on a screen page, ⚙ → “Pop out — always on top” (Chrome / Edge on desktop).

Without `firebase-config.js` filled in, the site runs in *demo mode* (data stays in one browser).

## 1. Firebase (once, ~5 min)

(Already done for this repo — kept for reference.) Use a **new** Firebase project for this app (so its rules don't touch other projects).

1. <https://console.firebase.google.com> → **Add project** → name it `stage-timer` (Analytics not needed).
2. **Build → Authentication → Get started → Sign-in method**: enable **Google** and **Anonymous**.
3. **Build → Firestore Database → Create database** → production mode → any location (e.g. `eur3`).
   Then the **Rules** tab → paste the contents of `firestore.rules` → **Publish**.
4. **Project settings (gear) → General → Your apps → Web (`</>`)** → register app `stage-timer` (no Hosting) → copy the `firebaseConfig` values into `firebase-config.js`.
5. **Authentication → Settings → Authorized domains** → **Add domain**: the address where the site will live (e.g. `stage-timer.netlify.app` or `sambukhartsev.github.io`).

## 2. Publish

**Netlify (same setup as other projects):** Netlify → Add new site → Import from GitHub → pick this repo → publish directory `.` → Deploy. Every push to `main` updates the site.

**or GitHub Pages:** repo → Settings → Pages → Deploy from branch → `main` / `(root)`. The site appears at `https://<user>.github.io/<repo>/`.

## Files

| File | What it is |
|---|---|
| `index.html` | Page layout and styles |
| `app.js` | All logic: sessions, timers, slots, sync, sign-in, screens |
| `firebase-config.js` | Your Firebase web config (public keys; data is protected by rules) |
| `firestore.rules` | Database access rules — paste into Firebase console |

## Data model (Firestore)

- `sessions/{id}` — `{ name, ownerUid, guest, createdAt, updatedAt, timers: {id: {...}}, slots: {id: {...}} }`
- `users/{uid}` — `{ template: { timers, slots } }`

Anyone signed in (guests included) who knows a session id can open and edit it — the id is a random 16-character string, so treat links as private.

## Clock blocks

“+ Add clock (real time)” adds a live clock. Pick its time zone per block (default Asia/Jerusalem, or a fixed GMT+2); the last zone you choose is saved to your account (`users/{uid}.tz`) and used for new clocks.

## Transparent overlay

- **Transparent screen link** (right panel): `…/?clear=1#/s/<id>/view` — no background, only digits and text. Works as an OBS / vMix *Browser Source*.
- **Stage Timer Overlay** (`overlay/`): Electron app — a fully transparent layer over a whole display, always on top; clicks pass through to the apps below. Timers sit where the session's screen layout puts them. Ctrl/⌘+Shift+E = edit layout (drag timers), Ctrl/⌘+Shift+H = hide/show, Ctrl/⌘+Shift+L = lock. Windows build: GitHub Actions. Mac build (on a Mac): `cd overlay && npm install && npm run dist:mac`.
