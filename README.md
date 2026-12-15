# Stage Timer

Synced stage timers for events: an admin panel with a running order of timed slots, and countdown / count-up screens that open on any device and any browser.

- **No sign-in:** you get a working session right away (saved under an anonymous account in this browser).
- **Sign in with Google:** your sessions are listed on the start page (by name, or by creation date `YYYY-MM-DD`), and you can save a template for new sessions.
- **Sharing:** the admin link edits the same session from several devices; screen links show one or more timers.
- **Always on top:** on a screen page, ⚙ → “Pop out — always on top” (Chrome / Edge on desktop).

Without `firebase-config.js` filled in, the site runs in *demo mode* (data stays in one browser).

## 1. Firebase (once, ~5 min)

Use a **new** Firebase project for this app (so its rules don't touch other projects).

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
