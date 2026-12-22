// The colour of a token (apps/studio/styles/tokens.css) for what CSS does not reach: a 2D canvas, a three.js material.
//   tokenColour("--st-ink-ruler")   its value as written ("#ffd34d"), in the theme on the page now
// Read it at each draw and draw again with onTheme() (ui/theme.ts); a value is kept per theme, so a canvas drawn every
// frame costs no style work. check-ui.mjs fails on a colour written in the Studio's TypeScript and on a name given to
// tokenColour() that tokens.css does not have.
import { themeShown, type Theme } from "./theme";

const kept: Record<Theme, Map<string, string>> = { light: new Map(), dark: new Map() };

export function tokenColour(token: `--${string}`): string {
  const known = kept[themeShown()];
  let value = known.get(token);
  if (!value) {
    value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    if (value) known.set(token, value); // empty: the stylesheet has not come yet
  }
  return value;
}
