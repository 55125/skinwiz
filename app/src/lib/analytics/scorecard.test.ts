// The weekly growth scorecard's channel and activation counting. `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { channelOf, weekStart } from "./core";
import { buildScorecard, type Landing } from "./scorecard";

const none = { utmSource: null, utmMedium: null, utmCampaign: null, referrer: null };

test("channelOf: tagged links win, then the referrer", () => {
  assert.deepEqual(channelOf({ ...none, utmSource: "clinic", utmMedium: "qr-review", utmCampaign: "smith-derm", referrer: "google.com" }), {
    group: "Clinic",
    label: "clinic / smith-derm",
  });
  assert.deepEqual(channelOf({ ...none, utmSource: "share", utmMedium: "avoid-list" }), { group: "Share", label: "share / avoid-list" });
  assert.deepEqual(channelOf({ ...none, utmSource: "instagram", utmCampaign: "reel-rx" }), { group: "Campaign", label: "instagram / reel-rx" });
  assert.deepEqual(channelOf({ ...none, referrer: "google.com" }), { group: "Search", label: "google" });
  assert.deepEqual(channelOf({ ...none, referrer: "google.co.uk" }), { group: "Search", label: "google" });
  assert.deepEqual(channelOf({ ...none, referrer: "search.brave.com" }), { group: "Search", label: "brave" });
  assert.deepEqual(channelOf({ ...none, referrer: "gemini.google.com" }), { group: "AI assistant", label: "gemini.google.com" });
  assert.deepEqual(channelOf({ ...none, referrer: "chatgpt.com" }), { group: "AI assistant", label: "chatgpt.com" });
  assert.deepEqual(channelOf({ ...none, referrer: "instagram.com" }), { group: "Social", label: "instagram" });
  assert.deepEqual(channelOf({ ...none, referrer: "t.co" }), { group: "Social", label: "x" });
  assert.deepEqual(channelOf({ ...none, referrer: "nea.org" }), { group: "Referral", label: "nea.org" });
  assert.deepEqual(channelOf(none), { group: "Direct", label: "direct" });
});

test("weekStart: Monday of the UTC week", () => {
  assert.equal(weekStart("2026-12-03"), "2026-11-30"); // Thursday
  assert.equal(weekStart("2026-11-30"), "2026-11-30"); // Monday
  assert.equal(weekStart("2026-12-06"), "2026-11-30"); // Sunday
});

test("buildScorecard: counts visitors, activations and retailer clicks per channel and week", () => {
  const l = (day: string, over: Partial<Landing>): Landing => ({ day, ...none, activated: false, retailerClick: false, ...over });
  const weeks = buildScorecard(
    [
      l("2026-12-01", { referrer: "google.com", activated: true }),
      l("2026-12-02", { referrer: "google.com" }),
      l("2026-12-02", { referrer: "bing.com", retailerClick: true }),
      l("2026-12-03", { utmSource: "clinic", utmCampaign: "smith-derm", activated: true }),
      l("2026-11-25", {}),
      l("2026-10-01", { activated: true }), // outside the weeks asked for
    ],
    ["2026-11-23", "2026-11-30"],
  );
  assert.deepEqual(
    weeks.map((w) => [w.week, w.visitors, w.activated, w.rate]),
    [
      ["2026-11-30", 4, 2, 50],
      ["2026-11-23", 1, 0, 0],
    ],
  );
  const search = weeks[0].groups.find((g) => g.group === "Search")!;
  assert.deepEqual([search.visitors, search.activated, search.retailerClicks, search.rate], [3, 1, 1, 33.3]);
  assert.deepEqual(
    weeks[0].channels.map((c) => [c.label, c.visitors]),
    [
      ["google", 2],
      ["bing", 1],
      ["clinic / smith-derm", 1],
    ],
  );
});
