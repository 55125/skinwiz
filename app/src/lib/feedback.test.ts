// Feedback form parsing and email: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackEmail, parseFeedback, safeFeedbackPage } from "./feedback";

const ok = { message: "The search box is great but slow on my phone.", elapsedMs: 9000 };

test("a normal message parses, with anonymous reply and unknown topic as other", () => {
  const r = parseFeedback({ ...ok, topic: "nonsense" });
  assert.deepEqual(r, { ok: true, spam: false, value: { topic: "other", message: ok.message, replyTo: null, page: null } });
});

test("honeypot or a too-fast submit is treated as spam, silently", () => {
  assert.deepEqual(parseFeedback({ ...ok, website: "http://spam" }), { ok: true, spam: true });
  assert.deepEqual(parseFeedback({ ...ok, elapsedMs: 300 }), { ok: true, spam: true });
});

test("empty, too long and bad email are rejected with a message", () => {
  assert.equal(parseFeedback({ elapsedMs: 9000, message: " hi " }).ok, false);
  assert.equal(parseFeedback({ elapsedMs: 9000, message: "x".repeat(4001) }).ok, false);
  assert.equal(parseFeedback({ ...ok, email: "not-an-email" }).ok, false);
  assert.equal(parseFeedback(null).ok, false);
});

test("a valid reply email is normalized", () => {
  const r = parseFeedback({ ...ok, email: "  Someone@Example.com " });
  assert.ok(r.ok && !r.spam && r.value.replyTo === "someone@example.com");
});

test("page is kept only as a same-site path", () => {
  assert.equal(safeFeedbackPage("/product/abc?x=1#y"), "/product/abc");
  assert.equal(safeFeedbackPage("//evil.example/x"), null);
  assert.equal(safeFeedbackPage("https://evil.example/"), null);
  assert.equal(safeFeedbackPage("/a<script>"), null);
});

test("the email escapes the message and lists the page and reply address", () => {
  const e = feedbackEmail(
    { topic: "problem", message: "<b>broken</b>\nsecond line", replyTo: "a@b.co", page: "/search" },
    "https://activelyskin.com/",
    new Date("2026-12-05T02:30:00Z"),
  );
  assert.match(e.subject, /feedback: Something isn't working - <b>broken<\/b>$/);
  assert.ok(e.html.includes("&lt;b&gt;broken&lt;/b&gt;"));
  assert.ok(!e.html.includes("<b>broken"));
  assert.ok(e.text.includes("From page: https://activelyskin.com/search"));
  assert.ok(e.text.includes("Reply to: a@b.co"));
  assert.ok(e.text.includes("2026-12-05 02:30 UTC"));
});
