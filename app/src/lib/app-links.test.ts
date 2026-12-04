import { test } from "node:test";
import assert from "node:assert/strict";
import { appleAppSiteAssociation, assetLinks } from "./app-links";

const PRINT = Array.from({ length: 32 }, () => "ab").join(":");

test("assetlinks stays off until a valid fingerprint is set", () => {
  assert.equal(assetLinks({}), null);
  assert.equal(assetLinks({ ANDROID_APP_CERT_SHA256: "not-a-print" }), null);
  const links = assetLinks({ ANDROID_APP_CERT_SHA256: ` ${PRINT} , junk` })!;
  assert.deepEqual(links[0].target.sha256_cert_fingerprints, [PRINT.toUpperCase()]);
  assert.equal(links[0].target.package_name, "com.activelyskin.mobile");
});

test("apple-app-site-association needs a 10-character Team ID", () => {
  assert.equal(appleAppSiteAssociation({}), null);
  assert.equal(appleAppSiteAssociation({ APPLE_TEAM_ID: "short" }), null);
  const aasa = appleAppSiteAssociation({ APPLE_TEAM_ID: "abcde12345" })!;
  assert.deepEqual(aasa.applinks.details[0].appIDs, ["ABCDE12345.com.activelyskin.mobile"]);
});
