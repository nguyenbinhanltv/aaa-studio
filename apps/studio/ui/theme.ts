// The interface theme (docs/planning/studio-redesign.md, UX2): Theo máy (the computer's own setting, the default), Sáng or
// Tối. `data-theme` on <html> picks a colour set of apps/studio/styles/tokens.css. The choice is this browser's, for every
// project; a link, a note or a snapshot never carries it, and the 3D stage ("Phông") does not follow it.
//   THEME_BOOT        the script vite.config.ts puts first in the <head> of every page, so the first paint has the theme
//   themeSetting()    what the user chose
//   themeShown()      the theme on the page now
//   setTheme(s)       choose and keep it; nothing reloads
//   nextTheme()       the button's round: from Theo máy to the one not showing, then the other one, then Theo máy again
//   onTheme(fn)       fn after the setting or the theme changed (here, in another tab, on the computer): canvases draw again
// Loaded by the project page too, and by vite.config.ts: no kit, no store, nothing touches the page while it loads.
import { t } from "../lang";
export type Theme = "light" | "dark";
export type ThemeSetting = "system" | Theme;

const KEY = "aaa_studio_theme_v1";
const LIGHT = "(prefers-color-scheme: light)";
export const THEME_NAMES: Record<ThemeSetting, string> = { system: t("System"), light: t("Light"), dark: t("Dark") };

export const THEME_BOOT = `(function(d,s){try{s=localStorage.getItem("${KEY}")}catch(e){}
if(s!=="light"&&s!=="dark")s=matchMedia("${LIGHT}").matches?"light":"dark";
d.dataset.theme=s;d.style.colorScheme=s})(document.documentElement)`;

const listeners = new Set<() => void>();
let setting: ThemeSetting | null = null;
let watching = false;

function read(): ThemeSetting {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}
const wanted = (): Theme => {
  const s = themeSetting();
  return s === "system" ? (matchMedia(LIGHT).matches ? "light" : "dark") : s;
};
function apply() {
  const t = wanted(),
    root = document.documentElement;
  if (root.dataset.theme !== t) root.dataset.theme = t;
  root.style.colorScheme = t;
  for (const fn of listeners) fn();
}

export const themeSetting = (): ThemeSetting => (setting ??= read());
export const themeShown = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
export function setTheme(s: ThemeSetting) {
  setting = s;
  try {
    if (s === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, s);
  } catch {
    // Storage is off: the choice lasts until the page closes.
  }
  apply();
}
export function nextTheme(): ThemeSetting {
  const other: Theme = themeShown() === "light" ? "dark" : "light",
    s = themeSetting(),
    system: Theme = matchMedia(LIGHT).matches ? "light" : "dark";
  setTheme(s === "system" ? other : s === system ? "system" : other);
  return themeSetting();
}
export function onTheme(fn: () => void) {
  listeners.add(fn);
  if (!watching) {
    watching = true;
    matchMedia(LIGHT).addEventListener("change", () => themeSetting() === "system" && apply());
    addEventListener("storage", (e) => {
      if (e.key !== KEY && e.key !== null) return;
      setting = read();
      apply();
    });
  }
}
