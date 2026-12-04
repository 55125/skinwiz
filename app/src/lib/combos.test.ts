// The hand-picked /can-i-use pairing pages (lib/combos.ts). `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANSWER_LABEL, COMBO_PAIRS, comboTitle, getComboPair } from "./combos";
import { ACTIVE_DEFINITIONS } from "../db/actives";
import { VERSUS_PAIRS } from "./versus";

test("slugs are unique, URL-safe and read as 'x-with-y'", () => {
  const slugs = COMBO_PAIRS.map((p) => p.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const s of slugs) assert.match(s, /^[a-z0-9]+(-[a-z0-9]+)*-with-[a-z0-9]+(-[a-z0-9]+)*$/, s);
  // No URL clash with the /vs pages either.
  for (const s of slugs) assert.ok(!VERSUS_PAIRS.some((v) => v.slug === s), s);
});

test("each pair has two tracked ingredients, an answer, a reason and steps", () => {
  const known = new Set(ACTIVE_DEFINITIONS.map((d) => d.id));
  for (const p of COMBO_PAIRS) {
    assert.notEqual(p.a, p.b, p.slug);
    assert.ok(known.has(p.a), `${p.slug}: ${p.a}`);
    assert.ok(known.has(p.b), `${p.slug}: ${p.b}`);
    assert.ok(p.answer in ANSWER_LABEL, p.slug);
    assert.match(p.why, /\.$/, p.slug);
    assert.ok(p.how.length > 0, p.slug);
    for (const s of p.how) assert.match(s, /\.$/, `${p.slug}: ${s}`);
  }
});

test("checked dates are real and not in the future; sources are https", () => {
  for (const p of COMBO_PAIRS) {
    assert.match(p.checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(Date.parse(p.checked) <= Date.now(), p.slug);
    for (const s of p.sources) assert.match(s.url, /^https:\/\//, `${p.slug}: ${s.url}`);
  }
});

test("titles and lookups", () => {
  assert.equal(comboTitle(getComboPair("retinol-with-vitamin-c")!), "Can I use retinol with vitamin C?");
  assert.equal(getComboPair("nope-with-nope"), undefined);
});
