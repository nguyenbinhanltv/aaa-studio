// UX2: the theme's commands and the button that shows the setting now (the foot of the rail, the blank editor's bar).
import { button } from "./button";
import { commands } from "./commands";
import { h } from "./dom";
import { icon } from "./icons";
import { nextTheme, onTheme, setTheme, THEME_NAMES, themeSetting, themeShown, type ThemeSetting } from "./theme";

const PICTURE = { system: "monitor", light: "sun", dark: "moon" } as const;
const isSetting = (v: unknown): v is ThemeSetting => v === "system" || v === "light" || v === "dark";

export function themeCommands() {
  commands.add(
    { id: "theme.next", title: "Đổi giao diện sáng, tối, theo máy", group: "Giao diện", run: () => nextTheme() },
    {
      id: "theme.set",
      title: "Chọn giao diện",
      group: "Giao diện",
      run(v) {
        if (!isSetting(v)) return false;
        setTheme(v);
        return true;
      },
    },
  );
}

/** The rail's: an icon over the setting's name. `bar`: a kit button in one line, for a bar with room for words. */
export function themeButton(bar = false) {
  const label = h("span", bar ? null : { data: { hook: "rail-label" }, class: "sh-rail-label" });
  const b = button(bar ? { variant: "outline", cmd: "theme.next" } : { variant: "bare", cmd: "theme.next", attrs: { class: "sh-theme sh-rail-row" } }, icon("monitor"), label);
  const show = () => {
    const s = themeSetting(),
      name = THEME_NAMES[s],
      now = s === "system" ? `${name} (đang ${THEME_NAMES[themeShown()].toLowerCase()})` : name;
    b.firstElementChild!.replaceWith(icon(PICTURE[s]));
    label.textContent = bar ? `Giao diện: ${name}` : name;
    b.setAttribute("aria-label", `Giao diện: ${now}`);
    b.title = `Giao diện: ${now}. Bấm để đổi.`;
  };
  show();
  onTheme(show);
  return b;
}
