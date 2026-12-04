# Actively store app (Android + iOS)

One [Capacitor](https://capacitorjs.com) shell for both stores. The app opens
the live site (`https://activelyskin.com/regimen?utm_source=app`), so every
website deploy reaches app users at once. A new store build is only needed
for native changes: plugins, permissions, icons, splash, app version.

What the app adds on top of the site:

- **Native barcode scanner** (`@capacitor/barcode-scanner`: ML Kit on
  Android, Apple's camera APIs on iOS). The site's scan button
  (`app/src/components/barcode-scanner.tsx`) uses it when it is there and
  falls back to the web camera scanner otherwise (`app/src/lib/native-app.ts`).
- **App Links / Universal Links**: activelyskin.com links open in the app
  once the website serves `/.well-known/assetlinks.json` and
  `/.well-known/apple-app-site-association` (`app/src/lib/app-links.ts`).
- **Offline screen** (`www/offline.html`) when the site can't load.
- Icons and splash generated from `assets/` (`npm run assets`).

Pages can tell they're in the app from `window.Capacitor` or the
`ActivelyApp` user agent suffix; the home-screen install card hides itself
there. Launches are tagged `utm_source=app` in the admin stats.

## Build

```sh
cd mobile
npm ci
npx cap sync          # after any plugin or config change
npm run android       # opens Android Studio
npm run ios           # opens Xcode (macOS only)
```

CI (`.github/workflows/mobile.yml`) builds an Android test APK on every PR
that touches `mobile/`; iOS builds on demand from the Actions tab.

**iOS to TestFlight:** Actions > "iOS TestFlight upload" > Run workflow
(`.github/workflows/ios-testflight.yml`). It archives on a GitHub Mac runner,
lets Apple manage signing through an App Store Connect API key (secrets
`ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`), and uploads the build. The
build number is the run number. Submitting to the App Store is a separate
step in App Store Connect.

Android needs Android 8.0+ (minSdk 26, required by the scanner); targets API 36.
iOS needs iOS 15+.

## Store setup still to do (Michael)

1. **Google Play** developer account ($25). An organization account (needs
   a D-U-N-S number for Actively LLC) skips the 12-tester / 14-day closed
   test that new personal accounts must run first.
2. **Apple Developer Program** ($99/yr), ideally as Actively LLC (also needs
   D-U-N-S). Then create the App ID `com.activelyskin.mobile` with the
   **Associated Domains** capability on.
3. **Signing**: create the Android upload key once, keep it and its
   password in 1Password and as GitHub secrets (never in git). Play App
   Signing holds the real signing key.
4. **Website settings** (Railway) once the accounts exist:
   - `ANDROID_APP_CERT_SHA256`: the SHA-256 fingerprints from Play Console >
     App integrity (app signing key and upload key, comma separated).
   - `APPLE_TEAM_ID`: the 10-character Team ID from the Apple account.
5. **Store listings**: screenshots, short description, privacy labels
   (Data safety / App Privacy), and the account deletion link
   (`https://activelyskin.com/account`).

Later: push notifications (recalls, check-ins) need a Firebase project for
Android and an APNs key for iOS.
