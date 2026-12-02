// The patch-test tools' per-browser settings, kept in one first-party
// functional cookie (sw_patchtest) so they survive visits: the panel the
// clinic uses, where its trays sit on the back, and whether the reader shows
// the back or a list. Settings only, never a patient's grades or name; the
// server doesn't read it. Listed under Cookies on /privacy.
//
// Value: v=<version>|s=<series id>|t=<series id>.<panels on the left>.<c|r>~...|w=<b|l>
// (only [a-z0-9.~|=-], so no escaping). A cookie from another version is
// ignored, which is how a change of panels makes everyone choose again.
import type { AcdsLayout } from "@/lib/patch-test-reading";

export const PATCH_TEST_COOKIE = "sw_patchtest";
// Bump to make every browser pick its panel again. 1: MDCS Custom replaced
// the ACDS 2017 tray (Dec 2026).
export const PATCH_TEST_SETTINGS_VERSION = 1;
const MAX_AGE = 365 * 86_400;

// Device storage the settings lived in before the cookie. Removed on first
// read and not carried over: after the panel change everyone picks again.
const OLD_KEYS = ["actively.reader.defaultSeries", "actively.reader.trayLayouts"];

export type PatchTestSettings = {
  series?: string;
  trayLayouts: Record<string, AcdsLayout>;
  view?: "back" | "list";
};

const ID = /^[a-z0-9-]{1,40}$/;

export function parsePatchTestSettings(raw: string | undefined | null): PatchTestSettings {
  const out: PatchTestSettings = { trayLayouts: {} };
  if (!raw) return out;
  const parts = new Map(
    raw.split("|").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i), p.slice(i + 1)] as const;
    }),
  );
  if (parts.get("v") !== String(PATCH_TEST_SETTINGS_VERSION)) return out;
  const s = parts.get("s");
  if (s && ID.test(s)) out.series = s;
  for (const t of (parts.get("t") ?? "").split("~")) {
    const [id, left, num] = t.split(".");
    const n = Number(left);
    if (id && ID.test(id) && Number.isInteger(n) && n > 0 && n < 20) out.trayLayouts[id] = { leftCount: n, numbering: num === "r" ? "rows" : "columns" };
  }
  const w = parts.get("w");
  if (w === "b" || w === "l") out.view = w === "b" ? "back" : "list";
  return out;
}

export function serializePatchTestSettings(v: PatchTestSettings): string {
  const parts = [`v=${PATCH_TEST_SETTINGS_VERSION}`];
  if (v.series && ID.test(v.series)) parts.push(`s=${v.series}`);
  const trays = Object.entries(v.trayLayouts)
    .filter(([id, l]) => ID.test(id) && Number.isInteger(l.leftCount) && l.leftCount > 0 && l.leftCount < 20)
    .map(([id, l]) => `${id}.${l.leftCount}.${l.numbering === "rows" ? "r" : "c"}`);
  if (trays.length) parts.push(`t=${trays.join("~")}`);
  if (v.view) parts.push(`w=${v.view === "back" ? "b" : "l"}`);
  return parts.join("|");
}

/** This browser's settings (empty on the server or with cookies blocked). */
export function loadPatchTestSettings(): PatchTestSettings {
  if (typeof document === "undefined") return { trayLayouts: {} };
  try {
    for (const k of OLD_KEYS) localStorage.removeItem(k);
  } catch {}
  try {
    const hit = document.cookie.split("; ").find((c) => c.startsWith(`${PATCH_TEST_COOKIE}=`));
    return parsePatchTestSettings(hit ? decodeURIComponent(hit.slice(PATCH_TEST_COOKIE.length + 1)) : null);
  } catch {
    return { trayLayouts: {} };
  }
}

/** Merges `patch` into the saved settings and writes the cookie. */
export function savePatchTestSettings(patch: Partial<PatchTestSettings>): void {
  if (typeof document === "undefined") return;
  const next = { ...loadPatchTestSettings(), ...patch };
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${PATCH_TEST_COOKIE}=${serializePatchTestSettings(next)}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch {}
}
