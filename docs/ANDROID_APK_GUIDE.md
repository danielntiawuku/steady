# Building & Releasing the Android APK

Steady uses a single storage adapter (`lib/storage.ts`) and a single reminder adapter (`lib/reminders.ts`). In the browser preview it stores entries in `localStorage`. Inside the Android APK it automatically switches to **Capacitor Preferences** and **Capacitor Local Notifications** — fully private and offline.

## One-time GitHub Secrets for signed releases

Keep the same signing keystore backed up safely so future APK updates install right over the previous version without erasing your friend's journal.

1. Generate a keystore locally:
   ```bash
   keytool -genkey -v -keystore steady-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias steady
   ```
2. Base64-encode the file:
   ```bash
   base64 -w 0 steady-release.jks
   ```
3. Add these four repository secrets under **Settings → Secrets and variables → Actions**:
   - `ANDROID_KEYSTORE_BASE64` — the base64 string above
   - `ANDROID_KEYSTORE_PASSWORD` — keystore password
   - `ANDROID_KEY_ALIAS` — `steady`
   - `ANDROID_KEY_PASSWORD` — key password

## Release flow

- **Pull requests:** Runs lint, TypeScript type-check, and `CAPACITOR_BUILD=true npm run build`.
- **Merge to `main`:** Same checks, then builds an installable debug/test APK under workflow Artifacts.
- **Tag `v*` (for example `v0.1.0`):** Builds a signed release APK and attaches `app-release.apk` directly to a new GitHub Release for your friend to download and install.

## Version code reminder

Before cutting each release tag, commit the generated `android/` folder if you customize icons or `versionCode`, and increment `versionCode` in `android/app/build.gradle` so Android treats it as an in-place update.
