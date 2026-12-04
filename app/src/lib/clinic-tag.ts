// Partner-clinic tagging for the growth scorecard. A partner clinic opens any
// page once with ?clinic=<code> (e.g. /clinic-tools/product-review?clinic=smith-derm);
// that browser then adds utm_source=clinic&utm_medium=<tool>&utm_campaign=<code>
// to the QR codes and patient links the clinic tools make, so visits from
// that clinic's patients show as "Clinic / <code>" on the admin scorecard.
// The code is a label we hand out, not a person's name; ?clinic=off clears it.

export const CLINIC_CODE_KEY = "sw_clinic";

/** A code as stored: lowercase letters, digits and dashes, 2 to 40 long. Null otherwise. */
export function cleanClinicCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{1,39}$/.test(v) ? v : null;
}

/** The URL with the clinic's tags added (existing utm tags are replaced). Unchanged when there's no code. */
export function tagClinicUrl(url: string, code: string | null, medium: string): string {
  if (!code) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("utm_source", "clinic");
    u.searchParams.set("utm_medium", medium);
    u.searchParams.set("utm_campaign", code);
    return u.toString();
  } catch {
    return url;
  }
}
