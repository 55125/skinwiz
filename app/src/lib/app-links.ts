// Files that let activelyskin.com links open in the store app (mobile/).
// Each stays a 404 until its setting is filled in on the website, so a
// half-set-up app never captures links.
export const APP_ID = "com.activelyskin.mobile";

/**
 * Android App Links: the SHA-256 fingerprints of the app's signing keys,
 * comma separated (Play Console > Test and release > App integrity: the app
 * signing key and the upload key).
 */
export function assetLinks(env: Record<string, string | undefined> = process.env) {
  const prints = (env.ANDROID_APP_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  if (!prints.length) return null;
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: { namespace: "android_app", package_name: APP_ID, sha256_cert_fingerprints: prints },
    },
  ];
}

/** iOS Universal Links: needs the Apple developer Team ID (10 characters). */
export function appleAppSiteAssociation(env: Record<string, string | undefined> = process.env) {
  const team = (env.APPLE_TEAM_ID ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9]{10}$/.test(team)) return null;
  // Every page except the API, admin and email-action links, which belong in a browser.
  return {
    applinks: {
      details: [
        {
          appIDs: [`${team}.${APP_ID}`],
          components: [
            { "/": "/api/*", exclude: true },
            { "/": "/admin*", exclude: true },
            { "/": "/email/*", exclude: true },
            { "/": "/*" },
          ],
        },
      ],
    },
  };
}
