// Inside the Android/iOS app (mobile/), the site runs in the app's WebView,
// which adds window.Capacitor and an "ActivelyApp" user agent suffix. The
// site never bundles Capacitor: it calls the native plugins the app shell
// registers, and every call has a plain-web fallback.
import { gtinFromRead } from "./barcode-read";

type PluginListener = { remove(): Promise<void> | void };
type CapacitorGlobal = {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
  Plugins?: Record<string, Record<string, (...args: never[]) => Promise<unknown>> | undefined>;
};

function capacitor(): CapacitorGlobal | null {
  if (typeof window === "undefined") return null;
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor ?? null;
}

/** Running inside the Actively store app rather than a browser. */
export function isNativeApp(): boolean {
  return capacitor()?.isNativePlatform?.() === true;
}

function plugin(name: string) {
  const cap = capacitor();
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.(name)) return null;
  return cap.Plugins?.[name] ?? null;
}

/** The app's own full-screen scanner is there (needs a native app build). */
export function hasNativeScanner(): boolean {
  return plugin("CapacitorBarcodeScanner") !== null;
}

// @capacitor/barcode-scanner reports formats as html5-qrcode enum numbers.
const NATIVE_FORMAT_NAMES: Record<number, string> = { 6: "DataMatrix", 9: "EAN-13", 10: "EAN-8", 14: "UPC-A", 15: "UPC-E" };
const ALL_FORMATS = 17;

export type NativeScan = { kind: "code"; gtin: string } | { kind: "cancelled" } | { kind: "unreadable" };

/** Opens the native scanner; resolves with the retail code read, or why there isn't one. */
export async function scanWithNativeScanner(): Promise<NativeScan> {
  const p = plugin("CapacitorBarcodeScanner");
  if (!p?.scanBarcode) return { kind: "unreadable" };
  try {
    const r = (await (p.scanBarcode as (o: unknown) => Promise<{ ScanResult?: string; format?: number }>)({
      hint: ALL_FORMATS,
      scanInstructions: "Hold the barcode inside the box",
      scanButton: false,
      android: { scanningLibrary: "mlkit" },
    })) ?? {};
    const text = r.ScanResult?.trim();
    if (!text) return { kind: "cancelled" };
    const gtin = gtinFromRead(text, NATIVE_FORMAT_NAMES[r.format ?? -1] ?? "");
    return gtin ? { kind: "code", gtin } : { kind: "unreadable" };
  } catch {
    // Closing the scanner rejects the call; so does a refused camera.
    return { kind: "cancelled" };
  }
}

/**
 * Calls back with the path of an activelyskin.com link the app was opened
 * from (App Links / Universal Links), so the WebView can go there.
 */
export function onAppLinkOpen(go: (path: string) => void): () => void {
  const app = plugin("App");
  if (!app?.addListener) return () => {};
  let handle: PluginListener | null = null;
  let cancelled = false;
  try {
    // The app shell's own plugin glue returns the listener handle directly,
    // while @capacitor/core returns a Promise of it. Accept both: calling
    // .then on the plain handle threw in the root layout and showed the
    // error page on every screen of the app (Dec 5 2026).
    const added = (app.addListener as (e: string, cb: (ev: { url: string }) => void) => PluginListener | Promise<PluginListener>)(
      "appUrlOpen",
      (ev) => {
        try {
          const u = new URL(ev.url);
          if (u.hostname === "activelyskin.com" || u.hostname === "www.activelyskin.com") go(`${u.pathname}${u.search}${u.hash}`);
        } catch {}
      },
    );
    Promise.resolve(added)
      .then((h) => {
        if (cancelled) h?.remove();
        else handle = h ?? null;
      })
      .catch(() => {});
  } catch {}
  return () => {
    cancelled = true;
    try {
      handle?.remove();
    } catch {}
  };
}
