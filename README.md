# TOMZ CHAT — by CodeForge
Discord-inspired chat. Built in phases. **Current: Phase 3 (profiles + Firestore).**

## Files
index.html, style.css, script.js, firebase.js, config.js, manifest.json, README.md

## Connect Firebase (one time, free Spark plan)
1. Go to https://console.firebase.google.com and click **Add project**. Name it `tomz-chat`. Google Analytics can be off.
2. In the project, click the **</>** (Web) icon, register an app named `tomz-chat`. Skip "Firebase Hosting".
3. Copy the `firebaseConfig` values it shows into **config.js**.
4. Left menu: **Build > Authentication > Get started > Sign-in method > Email/Password > Enable > Save**.
   (Users sign in with `username.tomz.io`; the site turns it into an internal email address for Firebase.)
5. **Authentication > Settings > Authorized domains > Add domain**: `YOURNAME.github.io` (after deploying) .
   `localhost` is already allowed.

## Run it
Open index.html with a local server (VS Code "Live Server") or upload to GitHub Pages.
Opening the file by double-click also works for Auth, but use Live Server if the browser blocks it.

## Test checklist
- Register `test` / password `secret1` -> you land in the app as `test.tomz.io`.
- Reload the page -> still logged in (always, unless you log in with "Remember me" off and close the tab).
- Settings > Account > Log out -> login screen returns.
- Register `test` again -> "That username is already taken."
- Wrong password -> "Wrong username or password."

## Notes
- Passwords are handled only by Firebase Authentication. They are never stored in localStorage.
- Password reset by email is impossible for username-only accounts. Planned fix in Phase 7:
  change password while logged in, plus an optional recovery email saved in the profile.
- The Firebase config in config.js is public by design. Protection comes from security rules (Phase 3+).

## GitHub Pages (full guide in Phase 8)
Repo > upload all files to the root > Settings > Pages > Deploy from branch `main` / root.

## Phase 3: Firestore database
1. Firebase Console > **Build > Firestore Database > Create database**. Choose **Production mode** and a location near you.
2. Open the **Rules** tab, delete everything, paste the contents of **firestore.rules**, click **Publish**.
3. Reload the site and log in. A profile is created automatically (older Phase 2 accounts too).

Test: change display name and profile picture in Settings > Account, reload, log in on another device/browser:
name, picture and appearance settings follow you.

Why pictures are not in Firebase Storage: new Storage buckets need a paid plan. Profile pictures are
shrunk to 128x128 and saved in Firestore instead (free). Chat file attachments (Phase 6) are discussed then.
