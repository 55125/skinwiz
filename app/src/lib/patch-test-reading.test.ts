import { test } from "node:test";
import assert from "node:assert/strict";
import { avoidIdsFrom, chambersFor, getSeries, nextGrade, readingWriteUp, type Grade } from "./patch-test-reading";

test("T.R.U.E. Test chambers: 36 positions, 9 is the negative control, 12 per panel", () => {
  const ch = chambersFor(getSeries("true-test"));
  assert.equal(ch.length, 36);
  assert.deepEqual(ch.map((c) => c.number), Array.from({ length: 36 }, (_, i) => i + 1));
  assert.equal(ch[8].item, null);
  assert.equal(ch[0].item?.name.toLowerCase().includes("nickel"), true);
  for (const panel of ["Panel 1", "Panel 2", "Panel 3"]) assert.equal(ch.filter((c) => c.group === panel).length, 12, panel);
});

test("taps cycle neg -> ?+ -> + -> ++ -> +++ -> IR -> neg", () => {
  let g: Grade = "neg";
  const seen = [];
  for (let i = 0; i < 6; i++) seen.push((g = nextGrade(g)));
  assert.deepEqual(seen, ["?+", "+", "++", "+++", "IR", "neg"]);
});

test("positives become avoid ids; doubtfuls only when asked; write-up lists each group", () => {
  const series = getSeries("true-test");
  const ch = chambersFor(series);
  const grades: Record<string, Grade> = { "1": "++", "6": "?+", "2": "IR", control: "neg" };
  const strict = avoidIdsFrom(ch, grades, false);
  assert.ok(strict.includes("nickel"));
  assert.ok(!strict.some((id) => id.startsWith("fragrance-mix")));
  assert.ok(avoidIdsFrom(ch, grades, true).length > strict.length);
  const text = readingWriteUp({ series, chambers: ch, grades, day: "d3", readDate: "2026-10-02" });
  assert.match(text, /Day 3 \(72 h\), read 2026-10-02/);
  assert.match(text, /Positive \(1\):\n- Nickel.*\(Panel 1, #1\): \+\+/);
  assert.match(text, /Doubtful \(1\):/);
  assert.match(text, /Irritant \(1\):/);
  assert.match(text, /Negative: 32 of 35 allergens\./);
  assert.match(text, /Negative control: negative\./);
});

test("other series are numbered 1..n with no control", () => {
  const ch = chambersFor(getSeries("core"));
  assert.ok(ch.length > 30);
  assert.ok(ch.every((c, i) => c.number === i + 1 && c.item));
});

test("ACDS core 2020 reads by position: 90 chambers, 9 panels on the back, clinic-set split", async () => {
  const { backSpec } = await import("./patch-test-reading");
  const series = getSeries("acds-2020");
  const ch = chambersFor(series);
  assert.equal(ch.length, 90);
  assert.ok(ch.every((c, i) => c.number === i + 1 && c.item));
  const spec = backSpec(series)!;
  assert.deepEqual(spec.left.map((p) => p.label), ["I", "II", "III", "IV", "V"]);
  assert.deepEqual(spec.right.map((p) => p.label), ["VI", "VII", "VIII", "IX"]);
  assert.equal(spec.rows, 5);
  const four = backSpec(series, { leftCount: 4, numbering: "rows" })!;
  assert.equal(four.left.length, 4);
  assert.equal(four.numbering, "rows");
  assert.equal(backSpec(series, { leftCount: 99, numbering: "columns" })!.right.length, 1);
  assert.equal(backSpec(getSeries("core")), null);
  const text = readingWriteUp({ series, chambers: ch, grades: { "66": "+" }, day: "d4" });
  assert.match(text, /Ethyleneurea melamine formaldehyde \(Panel VII, #66\): \+/);
});

test("80-allergen trays read on the back with half the panels on the left by default", async () => {
  const { backSpec } = await import("./patch-test-reading");
  for (const id of ["mdcs-custom", "nac-80"]) {
    const series = getSeries(id);
    assert.equal(chambersFor(series).length, 80, id);
    const spec = backSpec(series)!;
    assert.deepEqual(spec.left.map((p) => p.label), ["I", "II", "III", "IV"], id);
    assert.deepEqual(spec.right.map((p) => p.label), ["V", "VI", "VII", "VIII"], id);
    assert.equal(spec.rows, 5);
  }
});

test("the reader extends formaldehyde to its releasers by default, as the clinician sheet does", () => {
  const series = getSeries("true-test");
  const ch = chambersFor(series);
  const formaldehyde = ch.find((c) => c.item?.ids.includes("formaldehyde"))!;
  const ids = avoidIdsFrom(ch, { [formaldehyde.key]: "+" }, false);
  assert.ok(ids.includes("formaldehyde") && ids.includes("formaldehyde-and-releasers"), ids.join());
});

test("the write-up records what went to the patient", () => {
  const series = getSeries("true-test");
  const ch = chambersFor(series);
  const text = readingWriteUp({ series, chambers: ch, grades: { "1": "++" }, day: "d3", handout: { leftOff: ["Thimerosal"], given: ["printed"] } });
  assert.match(text, /Left off the patient's avoid list as not relevant: Thimerosal\./);
  assert.match(text, /Patient allergen handout given: printed\./);
  assert.doesNotMatch(readingWriteUp({ series, chambers: ch, grades: {}, day: "d3" }), /handout|Left off/);
});

test("the panel's size picks the series; 80 asks which tray", async () => {
  const { seriesForCount } = await import("./patch-test-reading");
  const ids = (n: number) => seriesForCount(n).map((s) => s.id);
  assert.deepEqual(ids(32), ["ebs-2023"]);
  assert.deepEqual(ids(35), ["true-test"]);
  assert.deepEqual(ids(36), ["true-test"]);
  assert.deepEqual(ids(90), ["acds-2020"]);
  // MDCS Custom first: the practice's own panel leads the "which tray?" list.
  assert.deepEqual(ids(80), ["mdcs-custom", "nac-80"]);
  assert.deepEqual(ids(100), ["core"]);
  assert.deepEqual(ids(64), []);
});

test("the settings cookie round-trips and ignores other versions, so a panel change makes everyone pick again", async () => {
  const { parsePatchTestSettings, serializePatchTestSettings, PATCH_TEST_SETTINGS_VERSION } = await import("./patch-test-settings");
  const v = { series: "mdcs-custom", trayLayouts: { "mdcs-custom": { leftCount: 3, numbering: "rows" as const }, "acds-2020": { leftCount: 5, numbering: "columns" as const } }, view: "list" as const };
  const raw = serializePatchTestSettings(v);
  assert.match(raw, /^[a-z0-9.~|=-]+$/);
  assert.deepEqual(parsePatchTestSettings(raw), v);
  assert.deepEqual(parsePatchTestSettings(raw.replace(`v=${PATCH_TEST_SETTINGS_VERSION}`, "v=0")), { trayLayouts: {} });
  assert.deepEqual(parsePatchTestSettings(undefined), { trayLayouts: {} });
  assert.deepEqual(parsePatchTestSettings(`v=${PATCH_TEST_SETTINGS_VERSION}|s=<x>|t=a.99.c`), { trayLayouts: {} });
});
