// Partner-clinic link tagging. `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanClinicCode, tagClinicUrl } from "./clinic-tag";

test("cleanClinicCode keeps short slug codes only", () => {
  assert.equal(cleanClinicCode(" Smith-Derm "), "smith-derm");
  assert.equal(cleanClinicCode("a"), null);
  assert.equal(cleanClinicCode("dr smith"), null);
  assert.equal(cleanClinicCode("x".repeat(41)), null);
  assert.equal(cleanClinicCode(undefined), null);
});

test("tagClinicUrl adds the clinic tags and keeps the rest", () => {
  assert.equal(
    tagClinicUrl("https://activelyskin.com/reactions?bag=1", "smith-derm", "qr-review"),
    "https://activelyskin.com/reactions?bag=1&utm_source=clinic&utm_medium=qr-review&utm_campaign=smith-derm",
  );
  assert.equal(
    tagClinicUrl("https://activelyskin.com/avoid?add=ni#x", "smith-derm", "qr-patch"),
    "https://activelyskin.com/avoid?add=ni&utm_source=clinic&utm_medium=qr-patch&utm_campaign=smith-derm#x",
  );
  assert.equal(tagClinicUrl("https://activelyskin.com/h/abc", null, "qr-handout"), "https://activelyskin.com/h/abc");
  assert.equal(tagClinicUrl("not a url", "smith-derm", "x"), "not a url");
});

test("tagShareUrl marks a link as shared from a card", async () => {
  const { tagShareUrl } = await import("./share-tag");
  assert.equal(
    tagShareUrl("https://activelyskin.com/product/abc?utm_source=clinic&utm_campaign=x", "product"),
    "https://activelyskin.com/product/abc?utm_source=share&utm_medium=product",
  );
  assert.equal(tagShareUrl("/relative", "product"), "/relative");
});
