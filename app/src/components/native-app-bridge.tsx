"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onAppLinkOpen } from "@/lib/native-app";

// Store app only (mobile/): when someone taps an activelyskin.com link and
// it opens the app, show that page. Does nothing in a browser.
export function NativeAppBridge() {
  const router = useRouter();
  useEffect(() => onAppLinkOpen((path) => router.push(path)), [router]);
  return null;
}
