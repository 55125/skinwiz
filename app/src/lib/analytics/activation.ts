// "Activated" visitors for the weekly growth scorecard (report.ts
// scorecardReport, /api/cron/scorecard, the admin Scorecard section).
//
// A daily visitor counts as activated when they do one of the things that
// make Actively useful on their own: save to their avoid list, add a product
// to My products or the routine, check a reaction, scan a barcode, or start
// an email sign-in. Each is stored as a "tool" event whose detail starts with
// "act:", against the same daily visitor id the page views use, so the
// scorecard can tie the action to how that visitor arrived that day. Nothing
// is linked across days (the salt is deleted daily), so this is a same-day
// measure by design.
import { cookies } from "next/headers";
import { clientIp, viaCloudflare } from "@/lib/anti-scrape";
import { ADMIN_COOKIE, isAdminCookie } from "@/lib/admin-auth";
import { cleanPath, geoFromHeaders, isBot, optedOut, type CleanEvent } from "./core";
import { recordEvent } from "./store";

export const ACTIVATION_PREFIX = "act:";

/** Server-recorded actions; the client ones (scan, reaction check) go through the beacon. */
export type ServerAction = "avoid-add" | "shelf-add" | "routine-add" | "email-start";

/** The page the request came from, path only, or the API path when unknown. */
function fromPath(request: Request): string {
  const ref = request.headers.get("referer");
  if (ref) {
    try {
      const p = cleanPath(new URL(ref).pathname);
      if (p) return p;
    } catch {
      // fall through
    }
  }
  return cleanPath(new URL(request.url).pathname) ?? "/";
}

/**
 * Records an activation action for this request's visitor. Same gates as the
 * beacon: nothing for bots, the signed-in admin, or GPC / Do Not Track
 * visitors. Never throws; statistics must not break a save.
 */
export async function recordActivation(request: Request, action: ServerAction): Promise<void> {
  try {
    const ua = request.headers.get("user-agent") ?? "";
    if (isBot(ua) || optedOut(request.headers)) return;
    const jar = await cookies();
    if (isAdminCookie(jar.get(ADMIN_COOKIE)?.value)) return;
    const event: CleanEvent = {
      kind: "tool",
      path: fromPath(request),
      referrer: null,
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      detail: `${ACTIVATION_PREFIX}${action}`,
      value: null,
      productId: null,
    };
    recordEvent(event, {
      ip: clientIp(request.headers) ?? "unknown",
      ua,
      geo: geoFromHeaders(request.headers, viaCloudflare(request.headers)),
    });
  } catch (err) {
    console.error("[analytics] activation failed:", (err as Error).message);
  }
}
