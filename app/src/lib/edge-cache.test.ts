import { test } from "node:test";
import assert from "node:assert/strict";
import { edgeCacheable } from "./edge-cache";

const req = (path: string, opts: { method?: string; headers?: Record<string, string>; cookies?: string[] } = {}) => ({
  method: opts.method ?? "GET",
  pathname: path.split("?")[0],
  search: new URLSearchParams(path.split("?")[1] ?? ""),
  headers: new Headers(opts.headers ?? {}),
  cookieNames: opts.cookies ?? [],
});

test("anonymous listing pages are cacheable", () => {
  for (const p of ["/concern/dry-skin-eczema", "/browse", "/search"]) assert.equal(edgeCacheable(req(p)), true, p);
  assert.equal(edgeCacheable(req("/browse", { method: "HEAD" })), true);
  assert.equal(edgeCacheable(req("/concern/acne", { cookies: ["sw_theme", "sw_patchtest"] })), true);
});

test("personalizing cookies are never cached", () => {
  for (const c of ["sw_avoid", "sw_profile", "sw_session"]) assert.equal(edgeCacheable(req("/concern/acne", { cookies: [c] })), false, c);
});

test("other pages, methods and client navigations are not cached", () => {
  for (const p of ["/", "/product/123", "/concern", "/concern/acne/x", "/browse/x", "/api/search", "/regimen"]) assert.equal(edgeCacheable(req(p)), false, p);
  assert.equal(edgeCacheable(req("/browse", { method: "POST" })), false);
  assert.equal(edgeCacheable(req("/browse", { headers: { rsc: "1" } })), false);
  assert.equal(edgeCacheable(req("/concern/acne?_rsc=abc12")), false);
  assert.equal(edgeCacheable(req("/browse?tier=1&sort=match")), true);
  assert.equal(edgeCacheable(req("/browse", { headers: { "next-router-prefetch": "1" } })), false);
});
