// Share links for the growth scorecard's "Share" channel: a link a visitor
// shares from one of our share buttons carries utm_source=share and
// utm_medium=<card>, so visits it brings show as "Share / <card>" on /admin.

export type ShareCard = "product" | "avoid-list" | "reaction-detective";

/** `url` (absolute) with the share tags set. Unchanged if it isn't a URL. */
export function tagShareUrl(url: string, card: ShareCard): string {
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "share");
    u.searchParams.set("utm_medium", card);
    u.searchParams.delete("utm_campaign");
    return u.toString();
  } catch {
    return url;
  }
}
