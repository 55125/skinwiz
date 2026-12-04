"use client";

import { useSyncExternalStore } from "react";
import { CLINIC_CODE_KEY, cleanClinicCode, tagClinicUrl } from "@/lib/clinic-tag";

// The partner-clinic code saved in this browser (lib/clinic-tag.ts), read
// after hydration so server and first client render agree (no tag).
function read(): string | null {
  try {
    return cleanClinicCode(localStorage.getItem(CLINIC_CODE_KEY));
  } catch {
    return null;
  }
}

const noop = () => () => {};

export function useClinicCode(): string | null {
  return useSyncExternalStore(noop, read, () => null);
}

/** `url` tagged with this browser's clinic code, if it has one. */
export function useClinicUrl(url: string, medium: string): string {
  const code = useClinicCode();
  return url ? tagClinicUrl(url, code, medium) : url;
}

/** Called on every page view (analytics-beacon.tsx): ?clinic=<code> saves the code, ?clinic=off clears it. */
export function captureClinicCode(params: URLSearchParams): void {
  const raw = params.get("clinic");
  if (raw === null) return;
  try {
    if (raw.trim().toLowerCase() === "off") localStorage.removeItem(CLINIC_CODE_KEY);
    else {
      const code = cleanClinicCode(raw);
      if (code) localStorage.setItem(CLINIC_CODE_KEY, code);
    }
  } catch {
    // storage blocked: links just stay untagged
  }
}
