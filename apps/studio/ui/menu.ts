// Studio v2 L3a: Dropdown Menu and Context Menu, keyed as the Radix menus and the
// WAI-ARIA menu pattern (MIT, LICENSES/shadcn-ui.txt):
//   trigger: aria-haspopup=menu, aria-expanded; Enter, Space or ArrowDown open on the first item, ArrowUp on the last
//   menu: role=menu, items role=menuitem / menuitemcheckbox; Up/Down move (no wrap, as Radix), Home/End, typing
//   jumps to the next item starting with the typed letters; Enter or Space choose and close; Esc closes and gives
//   focus back to the trigger; Tab or a press outside closes. Disabled items are skipped.
//   context menu: right click or the keyboard's menu key (Shift+F10) on the target opens it at the pointer.
import { h, layer, portal, uid } from "./dom";
import { glyph, kbd } from "./bits";
import { windowSize } from "../../../packages/core/view-size";

export type MenuEntry =
  | { label: string; /** For tests, as data-entry. */ id?: string; onSelect?: () => void; shortcut?: string; disabled?: boolean; /** Why it is off, in words: shown under the label, and the entry can be reached to be read. */ why?: string; destructive?: boolean; checked?: boolean }
  | { heading: string }
  | "separator";

function build(entries: MenuEntry[], label: string, close: (back: boolean) => void) {
  const el = h("div", { class: "ui-menu", role: "menu", "aria-label": label, "aria-orientation": "vertical", tabIndex: -1, id: uid("menu") });
  // The browser's own menu would lie over this one: Windows asks for it after the button is let go.
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  for (const e of entries) {
    if (e === "separator") el.append(h("div", { class: "ui-menu-sep", role: "separator" }));
    else if ("heading" in e) el.append(h("div", { class: "ui-menu-label", role: "presentation" }, e.heading));
    else {
      const check = e.checked !== undefined,
        off = !!e.why || e.disabled;
      const item: HTMLDivElement = h(
        "div",
        {
          class: "ui-menu-item",
          role: check ? "menuitemcheckbox" : "menuitem",
          tabIndex: -1,
          "aria-checked": check ? String(e.checked) : undefined,
          "aria-disabled": off ? "true" : undefined,
          data: { variant: e.destructive ? "destructive" : undefined, inset: check || undefined, why: e.why ? "" : undefined, entry: e.id },
          on: {
            click: () => {
              if (off) return;
              if (check) {
                e.checked = !e.checked;
                item.setAttribute("aria-checked", String(e.checked));
                item.firstElementChild!.replaceChildren(...(e.checked ? [glyph("check")] : []));
              }
              close(true);
              e.onSelect?.();
            },
            pointermove: () => (!off || !!e.why) && item.focus(),
          },
        },
        check && h("span", { class: "ui-menu-check" }, e.checked ? glyph("check") : null),
        h("span", { class: "ui-menu-text" }, e.label, e.why && h("span", { class: "ui-menu-why" }, e.why)),
        e.shortcut && h("span", { class: "ui-menu-shortcut" }, kbd(e.shortcut)),
      );
      el.append(item);
    }
  }
  const items = () => [...el.querySelectorAll<HTMLElement>('[role^="menuitem"]:is(:not([aria-disabled="true"]), [data-why])')];
  let typed = "",
    typedAt = 0;
  el.addEventListener("keydown", (e) => {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLElement);
    const to: number | null = e.key === "ArrowDown" ? Math.min(list.length - 1, i + 1) : e.key === "ArrowUp" ? Math.max(0, i < 0 ? list.length - 1 : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (to !== null) {
      e.preventDefault();
      list[to]?.focus();
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      (document.activeElement as HTMLElement)?.click();
    } else if (e.key === "Tab") {
      e.preventDefault();
      close(true);
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      // Typeahead as Radix: letters typed within 1 s add up; the search starts after the focused item.
      const now = performance.now();
      typed = now - typedAt > 1000 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = now;
      const repeat = typed.split("").every((c) => c === typed[0]);
      const needle = repeat ? typed[0] : typed;
      const order = [...list.slice(i + (repeat || typed.length === 1 ? 1 : 0)), ...list.slice(0, i + (repeat || typed.length === 1 ? 1 : 0))];
      order.find((it) => it.textContent!.trim().toLowerCase().startsWith(needle))?.focus();
    }
  });
  return { el, items };
}

function place(el: HTMLElement, x: number, y: number, above?: number) {
  const r = el.getBoundingClientRect(),
    win = windowSize();
  if (y + r.height > win.height - 4) y = above !== undefined ? above - r.height - 4 : win.height - r.height - 4;
  el.style.left = `${Math.max(4, Math.min(win.width - r.width - 4, x))}px`;
  el.style.top = `${Math.max(4, y)}px`;
}

/** A dropdown menu on `trigger` (a button). Returns open/close for tests and commands. */
export function dropdown(trigger: HTMLButtonElement, entries: MenuEntry[], label = trigger.textContent?.trim() || "Menu") {
  let pop: (() => void) | null = null;
  const close = (back: boolean) => {
    if (!pop) return;
    pop();
    pop = null;
    m.el.remove();
    trigger.setAttribute("aria-expanded", "false");
    trigger.dataset.state = "closed";
    if (back) trigger.focus();
  };
  const m = build(entries, label, close);
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-controls", m.el.id);
  const open = (at: "first" | "last" = "first") => {
    if (pop) return;
    portal().append(m.el);
    const r = trigger.getBoundingClientRect();
    place(m.el, r.left, r.bottom + 4, r.top);
    trigger.setAttribute("aria-expanded", "true");
    trigger.dataset.state = "open";
    pop = layer({ el: m.el, trigger, outside: true, dismiss: (why) => close(why === "escape") });
    const list = m.items();
    (at === "first" ? list[0] : list[list.length - 1])?.focus();
  };
  trigger.addEventListener("click", () => (pop ? close(true) : open()));
  trigger.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      open(e.key === "ArrowUp" ? "last" : "first");
    }
  });
  return { menu: m.el, open, close: () => close(false) };
}

/** A menu at a spot of the page, open until something is chosen or it is left; the focus goes to `back` then. */
export function menuAt(x: number, y: number, entries: MenuEntry[], label: string, back: HTMLElement) {
  let pop: (() => void) | null = null;
  const close = (returns: boolean) => {
    if (!pop) return;
    pop();
    pop = null;
    m.el.remove();
    if (returns) back.focus();
  };
  const m = build(entries, label, close);
  portal().append(m.el);
  place(m.el, x, y);
  pop = layer({ el: m.el, outside: true, dismiss: (why) => close(why === "escape") });
  m.items()[0]?.focus();
  return { menu: m.el, close: () => close(false) };
}

/** A context menu on `target`: right click or Shift+F10 opens it where the pointer (or the focused target) is. */
export function contextMenu(target: HTMLElement, entries: MenuEntry[], label: string) {
  let open: { close(): void } | null = null;
  target.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    open?.close();
    const r = target.getBoundingClientRect();
    const keyboard = e.clientX === 0 && e.clientY === 0;
    open = menuAt(keyboard ? r.left + 8 : e.clientX, keyboard ? r.top + 8 : e.clientY, entries, label, target);
  });
}
