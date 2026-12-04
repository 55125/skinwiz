import type { CapacitorConfig } from "@capacitor/cli";

// One shell for both stores. The app opens the live site, so a website
// deploy reaches app users at once with no store update; only native changes
// (plugins, icons, permissions) need a new build. Pages tell they're inside
// the app from the "ActivelyApp" user agent suffix and window.Capacitor.
const config: CapacitorConfig = {
  appId: "com.activelyskin.mobile",
  appName: "Actively",
  // Not loaded while server.url is set; holds the offline screen.
  webDir: "www",
  appendUserAgent: "ActivelyApp",
  backgroundColor: "#efeee9",
  server: {
    url: "https://activelyskin.com/regimen?utm_source=app",
    // Shown when the site can't load (no signal, site down); its "Try again"
    // button reloads the site.
    errorPath: "offline.html",
    cleartext: false,
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "automatic",
    limitsNavigationsToAppBoundDomains: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: "#efeee9",
      showSpinner: false,
    },
    StatusBar: {
      overlaysWebView: false,
      backgroundColor: "#006761",
      style: "DARK",
    },
  },
};

export default config;
