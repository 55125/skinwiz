import type { Metadata, Viewport } from "next";
import { Fraunces, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { siteUrl } from "@/lib/site-url";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/brand";
import { AnalyticsBeacon } from "@/components/analytics-beacon";
import { ServiceWorker } from "@/components/service-worker";
import { NativeAppBridge } from "@/components/native-app-bridge";
import { MetaConsent } from "@/components/meta-consent";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Display serif for h1/h2 only (see globals.css); body and card titles stay
// in Geist so dense UI text keeps its compact sans look.
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
  axes: ["opsz", "SOFT"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// metadataBase lets every page give relative canonical/OpenGraph URLs; the
// title template appends the brand so pages set only their own title.
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${SITE_NAME} — OTC skincare, ingredient by ingredient`,
    template: `%s — ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  // No og:title/description here: child pages don't merge openGraph, so a
  // root value would be inherited verbatim by every page. Without one,
  // share previews fall back to each page's own <title> and description.
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_US" },
  twitter: { card: "summary" },
  // Home-screen install on iPhone/iPad (Android reads app/manifest.ts).
  appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: "default" },
};

// Browser and installed-app toolbar color: the brand teal from icon.svg.
export const viewport: Viewport = {
  themeColor: "#006761",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the theme script below may add data-theme to
    // <html> before React hydrates.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${fraunces.variable} h-full antialiased`}
    >
      <head>
        {/* Applies a saved Light/Dark choice before first paint, so there's no
            flash of the other theme (lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* Impact affiliate network domain verification -- literal tag as
            given (note: Impact's snippet uses value=, not the standard
            content= attribute; Next's metadata API would normalize that
            away, so this is added as raw JSX instead to preserve it
            exactly). React's meta-tag typing has no `value` attribute
            (it's non-standard), hence the cast. Site-wide via the root
            layout rather than homepage-only since that's a superset of
            what Impact asked for. */}
        <meta name="impact-site-verification" {...({ value: "564231ad-1299-4483-8468-d82b52da5637" } as Record<string, string>)} />
      </head>
      <body className="min-h-full flex flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-2 focus:shadow"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">{children}</main>
        <SiteFooter />
        <AnalyticsBeacon />
        {/* After the beacon: its landing event must be stored before the pixel loads. */}
        <MetaConsent />
        <ServiceWorker />
        <NativeAppBridge />
      </body>
    </html>
  );
}
