// The hand-picked /vs comparison pages (lib/versus.ts). `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { VERSUS_PAIRS, getVersusPair, versusPairsFor } from "./versus";
import { ACTIVE_DEFINITIONS } from "../db/actives";

test("slugs are unique, URL-safe and read as 'x-vs-y'", () => {
  const slugs = VERSUS_PAIRS.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*-vs-[a-z0-9]+(-[a-z0-9]+)*$/, s);
});

test("each pair compares two different things and leads with a verdict for each side", () => {
  for (const p of VERSUS_PAIRS) {
    assert.notEqual(p.a, p.b, p.slug);
    for (const field of [p.aName, p.bName, p.decision, p.chooseA, p.chooseB, p.sameJob]) assert.ok(field.trim().length > 0, p.slug);
    // "Choose X if ..." reads on: the verdicts start lower-case and end in a full stop.
    for (const v of [p.chooseA, p.chooseB]) {
      assert.match(v, /^[a-z]/, `${p.slug}: ${v}`);
      assert.match(v, /\.$/, `${p.slug}: ${v}`);
    }
  }
});

test("checked dates are real dates, not in the future", () => {
  for (const p of VERSUS_PAIRS) {
    assert.match(p.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(!Number.isNaN(Date.parse(p.checked)), p.slug);
    assert.ok(Date.parse(p.checked) <= Date.now(), p.slug);
  }
});

test("sources are https links", () => {
  for (const p of VERSUS_PAIRS) for (const s of p.sources) assert.match(s.url, /^https:\/\//, `${p.slug}: ${s.url}`);
});

test("ingredient pairs use tracked actives, so their pages have a summary and uses", () => {
  const known = new Set(ACTIVE_DEFINITIONS.map((d) => d.id));
  for (const p of VERSUS_PAIRS.filter((x) => x.kind === "ingredient")) {
    assert.ok(known.has(p.a), `${p.slug}: ${p.a}`);
    assert.ok(known.has(p.b), `${p.slug}: ${p.b}`);
  }
});

test("lookups", () => {
  assert.equal(getVersusPair("benzoyl-peroxide-vs-salicylic-acid")?.a, "benzoyl-peroxide");
  assert.equal(getVersusPair("nope-vs-nope"), undefined);
  assert.ok(versusPairsFor("ingredient", "salicylic-acid").length >= 2);
  assert.deepEqual(versusPairsFor("product", "not-a-product"), []);
});
