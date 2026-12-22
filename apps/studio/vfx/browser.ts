import { h } from "../ui/dom";
import { button } from "../ui/button";
import type { Cast, EffectsCapability, RoomInfo } from "../../../packages/project-api/effects";
import { emptyState } from "../ui/bits";
import type { Clip } from "../timeline";
import "./browser.css";

const fold = (value: string) => value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");

/** One item whose takes the list shows (the project's effects capability, `takes`). */
export type Takes = NonNullable<EffectsCapability["takes"]>[number];

// The item's takes, as the project declares them (its effects capability). An item with its own clip clock: these rows
// select the very same take as the animation workspace, including the chapter's offset into the full score.
export function swordBrowser() {
  const filter = h("input", { class: "st-search", type: "search", placeholder: "Tìm chiêu …", "aria-label": "Tìm chiêu " });
  const list = h("div", { class: "vx-takes" });
  const empty = emptyState({ compact: true, hidden: true, say: "Không tìm thấy chiêu phù hợp." });
  const root = h("div", { class: "vx-swords", hidden: true }, filter, list, empty);
  const rows = new Map<string, HTMLButtonElement>();
  let selected: HTMLButtonElement | undefined;
  /** The item the search box names. */
  let named = "";
  filter.onkeydown = e => e.stopPropagation();
  function draw() {
    const query = fold(filter.value.trim());
    for (const group of list.querySelectorAll("details")) {
      let count = 0;
      for (const b of group.querySelectorAll("button")) {
        b.hidden = !fold(b.title).includes(query);
        if (!b.hidden) count++;
      }
      group.hidden = count === 0;
      group.open = !!query || group === list.firstElementChild;
    }
    empty.hidden = !!list.querySelector("button:not([hidden])");
  }
  filter.oninput = draw;
  return {
    root,
    populate(avatar: Takes | undefined, takes: Clip[]) {
      if (!avatar) takes = [];
      else if (named !== avatar.item) {
        named = avatar.item;
        filter.placeholder = "Tìm chiêu " + avatar.name + "…";
        filter.setAttribute("aria-label", "Tìm chiêu " + avatar.name);
      }
      rows.clear();
      list.replaceChildren();
      root.hidden = !takes.length;
      filter.value = "";
      const groups = new Map<string, HTMLDetailsElement>();
      for (const c of takes) {
        const title = avatar!.complete(c.name) ? "Chiêu hoàn chỉnh" : c.group ?? "Các đoạn";
        let group = groups.get(title);
        if (!group) {
          group = h("details", null, h("summary", null, title));
          groups.set(title, group);
          list.append(group);
        }
        const id = "clip:" + avatar!.item + ":" + c.name;
        const row = button({ variant: "bare", cmd: "vfx.pick", args: id,
          attrs: { class: "vx-take", data: { src: id }, title: [c.group, c.label, c.name].join(" · ") },
        }, h("span", null, c.label ?? c.name), h("small", null, c.dur.toFixed(1) + " s"));
        group.append(row);
        rows.set(id, row);
      }
      draw();
    },
    mark(id?: string) {
      const row = id ? rows.get(id) : undefined;
      if (row === selected) return;
      selected?.removeAttribute("aria-current");
      selected = row;
      row?.setAttribute("aria-current", "true");
    },
  };
}

/** The Thư viện VFX's browser: the rooms and their search; `slot` holds the open room's panel and the test sources
 *  (the player's `libraryPart`, Studio v3 W6). `library`: the project declares the reference library, whose 98 cards
 *  the browser links to. */
export function roomBrowser(slot: HTMLElement, ROOMS: readonly RoomInfo[], casts: readonly Cast[], library = false) {
  const search = h("input", { class: "st-search", type: "search", placeholder: "Tìm phòng, hiệu ứng…", "aria-label": "Tìm phòng VFX" });
  const list = h("div", { class: "vx-directory" });
  const rows = ROOMS.filter(r => r.ready).map(r => {
    const cast = casts.some(c => c.id === r.id);
    const row = button({ variant: "bare", cmd: cast ? "vfx.cast." + r.id : "vfx.room.open", args: r.id,
      attrs: { title: r.topics, class: "vx-room", data: { room: r.id } },
    }, h("span", null, r.title), h("small", null, r.summary ?? r.range));
    list.append(row);
    return { row, text: fold([r.id, r.title, r.range, r.topics].join(" ")) };
  });
  const empty = emptyState({ compact: true, hidden: true, say: "Không tìm thấy phòng phù hợp." });
  search.oninput = () => {
    const terms = fold(search.value.trim()).split(/\s+/);
    for (const { row, text } of rows) row.hidden = !terms.every(t => text.includes(t));
    empty.hidden = rows.some(r => !r.row.hidden);
  };
  search.onkeydown = e => e.stopPropagation();
  return h("section", { class: "sh-panel sh-empty vx-browser", data: { pane: "Thư viện VFX" } },
    h("strong", null, "Phòng thử VFX"), slot, search, list, empty,
    library ? button({ variant: "bare", cmd: "ui.show", args: "dock:Thư viện" }, "98 hiệu ứng tham khảo") : null,
    button({ variant: "bare", cmd: "ws.show", args: "vfx" }, "Về Kỹ năng VFX"));
}
