// Light/dark choice, kept in one first-party functional cookie (sw_theme) so
// it survives visits. No cookie means "follow the device", which is also what
// a visitor without JavaScript gets. The server never reads it: an inline
// script in the root layout applies it before first paint (no flash), so
// pages stay static. Listed under Cookies on /privacy.

export const THEME_COOKIE = "sw_theme";
export type ThemeChoice = "system" | "light" | "dark";
const MAX_AGE = 365 * 86_400;
const EVENT = "actively-theme";

// Runs in <head> before the body is parsed. Only an explicit choice sets
// data-theme; otherwise the CSS follows prefers-color-scheme on its own.
export const THEME_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/);if(m)document.documentElement.setAttribute("data-theme",m[1])}catch(e){}})()`;

export function currentTheme(): ThemeChoice {
  if (typeof document === "undefined") return "system";
  const t = document.documentElement.getAttribute("data-theme");
  return t === "light" || t === "dark" ? t : "system";
}

export function setTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", choice);
  try {
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      choice === "system"
        ? `${THEME_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
        : `${THEME_COOKIE}=${choice}; Max-Age=${MAX_AGE}; Path=/; SameSite=Lax${secure}`;
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

export function subscribeTheme(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}
