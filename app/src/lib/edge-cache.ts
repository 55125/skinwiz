// Lets Cloudflare keep anonymous copies of the listing pages (topic, browse,
// search) for a few minutes, so a flood of first-visit loads is answered at
// the edge instead of by our single container (Dec 5 2026 outage).
//
// Only for visitors without any cookie that personalizes these pages:
//   sw_avoid   - avoid list (product grid, free-from filters, avoid switch)
//   sw_profile - skin profile (match sort, product grid)
//   sw_session - device session; signed-in people's saved avoid list/profile
// Theme and patch-test cookies are read in the browser only, so they don't
// change the HTML.
//
// Next's client navigations and prefetches (RSC payloads) must never be
// cached under a page's URL. Next strips the RSC/router headers and the _rsc
// parameter before the proxy runs, so the checks below can't see them in
// practice; the Cloudflare Cache Rule is what excludes those requests (it
// sees the raw request). The checks stay in case Next stops stripping them.
//
// The Cloudflare Cache Rule ("Listing pages — edge cache") mirrors the same
// checks, so a cached copy is never served to someone whose page would differ. Browsers still get
// Next's own no-store Cache-Control; only Cloudflare reads this header.

export const EDGE_CACHE_HEADER = "Cloudflare-CDN-Cache-Control";
export const EDGE_CACHE_SECONDS = 300;

const CACHEABLE_PATH = /^\/(browse|search)$|^\/concern\/[^/]+$/;
export const PERSONAL_COOKIES = ["sw_avoid", "sw_profile", "sw_session"] as const;

export function edgeCacheable(req: {
  method: string;
  pathname: string;
  search: URLSearchParams;
  headers: Headers;
  cookieNames: string[];
}): boolean {
  if (req.method !== "GET" && req.method !== "HEAD") return false;
  if (!CACHEABLE_PATH.test(req.pathname)) return false;
  if (req.search.has("_rsc")) return false;
  if (req.headers.has("rsc") || req.headers.has("next-router-prefetch") || req.headers.has("next-router-state-tree")) return false;
  return !req.cookieNames.some((n) => (PERSONAL_COOKIES as readonly string[]).includes(n));
}

export function edgeCacheValue(): string {
  return `max-age=${EDGE_CACHE_SECONDS}`;
}
