import type { Sound, AudioVoiceHandle } from "../../../packages/project-api/audio"
// Studio v3 W5: the Thư viện SFX workspace, loaded when the workspace first opens (its own chunk; apps/studio/studio.ts
// imports it then). Three parts:
//   browser  every sound of projects/studio-demo/studio/audio/catalogue.ts, searched (accents optional) and grouped by source or by who
//            plays it; the arrows move between rows (the keymap's lists)
//   inspector "Âm đang chọn": its parameters as the code sets them (read only), its takes, Nghe / Dừng / Đo, the moves
//            that call it (projects/studio-demo/studio/audio/uses.ts) and the Foley regions it mixes in, or, for a region, the sounds using it
//   dock     "Đo âm": waveform, spectrum and loudness (apps/studio/sfx/measure.ts, an OfflineAudioContext)
// Listening goes through the game's mixer (combatAudio.playBuffer), so the top bar's #mute silences it; the panel
// says so instead of playing. Nothing is saved: editing a sound's parameters is a later step (docs/roadmap.md 1.2).
// The timeline has no SFX lane yet (apps/studio/ui/lanes.ts): a cue's frame on HIYUKI's clip is shown here instead.
// Commands: sfx.pick (id), sfx.variant (n), sfx.play, sfx.stop, sfx.measure (id or { id, variant }; gives the numbers).
import "./sfx.css";
import { h, keyed } from "../ui/dom";
import { badge } from "../ui/bits";
import { button } from "../ui/button";
import { commands } from "../ui/commands";
import { fold } from "../ui/command";
import { searchField, selectField } from "../ui/field";
import { effect, signal } from "../ui/store";
import { measure as measureMeters } from "../ui/table";
import { measure, type Measurement } from "./measure";

import type { SoundLibrary } from "../../../packages/project-api/audio"

type GroupBy = "source" | "who";
const NO_USE = "Chưa chiêu nào gọi";

/** `library`: the project's sound library (its audio capability), loaded by the caller. */
export function sfxLibrary(o: { browser: HTMLElement; inspector: HTMLElement; dock: HTMLElement; library: SoundLibrary }) {
  const { output: combatAudio, loadBank, catalogue, foleyOf, renderSound, SOURCES, usesOf } = o.library;
  const cueOwner = o.library.cues?.owner ?? "",
    cueGroup = o.library.cues?.group ?? "";
  const sounds = catalogue();
  const byId = new Map(sounds.map((s) => [s.id, s]));
  const bank = loadBank();
  const query = signal("");
  const groupBy = signal<GroupBy>("source");
  const picked = signal<Sound | null>(null);
  const variant = signal(0);
  const muted = signal(combatAudio.isMuted);
  combatAudio.subscribe((m) => muted.set(m.muted));

  const usesText = (s: Sound) => usesOf(s.key).map((u) => `${u.who} ${u.move}`).join(" ");
  const haystack = new Map(sounds.map((s) => [s.id, fold([s.label, s.key, s.group, SOURCES[s.source], usesText(s)].join(" "))]));
  const whoOf = (s: Sound) => {
    if (s.source === "cue") return [cueOwner+" · "+cueGroup];
    if (s.source === "foley") return ["Kho foley (nguồn của âm khác)"];
    const who = [...new Set(usesOf(s.key).map((u) => u.who))];
    return who.length ? who : [NO_USE];
  };

  // ---- browser ----
  const count = h("span", { class: "sfx-count", "aria-live": "polite" });
  const search = searchField({ label: "Tìm âm", placeholder: "Tìm âm: tên, khe, chiêu…", class: "ui-input sfx-search", onInput: (t) => query.set(t) });
  const groupSelect = selectField({
    label: "Nhóm theo",
    class: "sfx-groupby",
    value: "source",
    options: [
      { value: "source", label: "Nguồn" },
      { value: "who", label: "Ai dùng" },
    ],
    onChange: (v) => groupBy.set(v as GroupBy),
  });
  const list = h("div", { class: "sfx-list", role: "region", "aria-label": "Danh sách âm" });
  const none = h("p", { class: "sfx-empty", hidden: true }, "Không có âm nào khớp.");
  o.browser.replaceChildren(h("div", { class: "sfx-head" }, h("strong", null, "Thư viện SFX"), count), search, groupSelect.root, none, list);
  const mark = (id: string | undefined) => {
    for (const b of list.querySelectorAll<HTMLElement>(".sfx-row")) b.setAttribute("aria-pressed", String(b.dataset.sfx === id));
  };

  const row = (s: Sound) =>
    button(
      { variant: "bare", cmd: "sfx.pick", args: s.id, attrs: { class: "sfx-row", data: { sfx: s.id, source: s.source }, title: s.key } },
      h("span", { class: "sfx-row-label" }, s.label),
      h("span", { class: "sfx-row-key" }, s.source === "slot" ? s.key.replace(/^sfx_/, "") : s.key),
      ...(s.variants > 1 ? [h("span", { class: "sfx-row-n", title: s.variants + " biến thể" }, "×" + s.variants)] : []),
    );
  type Group = { key: string; title: string; items: Sound[] };
  effect(() => {
    const q = fold(query().trim());
    const shown = sounds.filter((s) => !q || haystack.get(s.id)!.includes(q));
    const groups = new Map<string, Group>();
    const put = (key: string, title: string, s: Sound) => {
      const g = groups.get(key) ?? { key, title, items: [] };
      g.items.push(s);
      groups.set(key, g);
    };
    for (const s of shown) {
      if (groupBy() === "source") put(s.source + "|" + s.group, `${SOURCES[s.source]} · ${s.group}`, s);
      else for (const w of whoOf(s)) put("who|" + w, w, s);
    }
    const ordered = [...groups.values()];
    if (groupBy() === "who") ordered.sort((a, b) => +(a.title === NO_USE) - +(b.title === NO_USE));
    count.textContent = `${shown.length} / ${sounds.length} âm`;
    // keyed() runs `fill` on a group it keeps; a new group is filled as it is made.
    const fill = (el: HTMLElement, g: Group) => {
      el.querySelector("h3")!.textContent = `${g.title} (${g.items.length})`;
      keyed(el.querySelector(".sfx-group-rows")!, g.items, (s) => s.id, row);
    };
    keyed(
      list,
      ordered,
      (g) => g.key,
      (g) => {
        const el = h("section", { class: "sfx-group", data: { group: g.key } }, h("h3", { class: "sfx-group-title" }), h("div", { class: "sfx-group-rows" }));
        fill(el, g);
        return el;
      },
      fill,
    );
    none.hidden = ordered.length > 0;
    mark(picked.peek()?.id);
  });
  effect(() => mark(picked()?.id));

  // ---- inspector ----
  const title = h("h2", { class: "sfx-title" });
  const meta = h("div", { class: "sfx-meta" });
  const takes = h("div", { class: "sfx-takes" });
  const actions = h(
    "div",
    { class: "sfx-actions" },
    button({ cmd: "sfx.play", size: "sm" }, "Nghe"),
    button({ cmd: "sfx.stop", size: "sm", variant: "outline" }, "Dừng"),
    button({ cmd: "sfx.measure", size: "sm", variant: "secondary" }, "Đo"),
  );
  const muteNote = h("p", { class: "sfx-note", role: "status" });
  const params = h("dl", { class: "sfx-params" });
  const usesBox = h("div", { class: "sfx-uses" });
  const laneNote = h("p", { class: "sfx-note" });
  const body = h("div", { class: "sfx-inspector", hidden: true }, title, meta, takes, actions, muteNote, h("h3", null, "Tham số (chỉ xem)"), params, usesBox, h("h3", null, "Làn SFX"), laneNote);
  const empty = h("p", { class: "sfx-empty" }, "Chọn một âm trong danh mục bên trái.");
  o.inspector.replaceChildren(empty, body);
  effect(() => (muteNote.textContent = muted() ? "Đang tắt tiếng: Nghe không phát gì. Bật lại bằng phím M hoặc nút loa trên thanh trên." : ""));

  let reverse: Map<string, string[]> | null = null;
  /** Which sounds mix in each Foley region; worked out once, the first time a region is picked. */
  const usersOfRegion = (name: string) => {
    if (!reverse) {
      reverse = new Map();
      for (const s of sounds) {
        if (s.source === "foley") continue;
        for (let v = 0; v < s.variants; v++)
          for (const r of foleyOf(s.key, v)) {
            const l = reverse.get(r) ?? [];
            if (!l.includes(s.id)) l.push(s.id);
            reverse.set(r, l);
          }
      }
    }
    return reverse.get(name) ?? [];
  };
  const pickButton = (id: string) => {
    const s = byId.get(id);
    return s ? button({ variant: "bare", cmd: "sfx.pick", args: id, attrs: { class: "sfx-link" } }, s.label) : null;
  };

  function showPicked(s: Sound) {
    empty.hidden = true;
    body.hidden = false;
    title.textContent = s.label;
    meta.replaceChildren(badge(SOURCES[s.source], "secondary"), badge(s.group, "outline"), h("code", null, s.key));
    takes.replaceChildren();
    if (s.variants > 1)
      takes.append(
        selectField({
          label: "Biến thể",
          value: String(variant.peek()),
          options: Array.from({ length: s.variants }, (_, i) => ({ value: String(i), label: `Biến thể ${i + 1}` })),
          onChange: (v) => void commands.run("sfx.variant", Number(v)),
        }).root,
      );
    params.replaceChildren(...s.params.flatMap(([k, v]) => [h("dt", null, k), h("dd", null, v)]));
    const uses = usesOf(s.key);
    const parts: Node[] = [];
    if (s.source === "foley") {
      parts.push(h("h3", null, "Âm dùng mẫu này"));
      const users = usersOfRegion(s.key);
      parts.push(users.length ? h("div", { class: "sfx-links" }, users.map(pickButton)) : h("p", { class: "sfx-note" }, "Chưa âm nào trộn mẫu này."));
    } else {
      parts.push(h("h3", null, "Chiêu dùng âm này"));
      if (s.source === "cue") parts.push(h("ul", null, h("li", null, h("strong", null, cueOwner), " · "+cueGroup+", khung ", s.params[0][1].split(" ")[0])));
      else if (uses.length) parts.push(h("ul", null, uses.map((u) => h("li", null, h("strong", null, u.who), " · ", u.move, " ", h("code", { class: "sfx-file" }, u.file)))));
      else parts.push(h("p", { class: "sfx-note" }, NO_USE + " trong Studio."));
      const regions = [...new Set(Array.from({ length: s.variants }, (_, v) => foleyOf(s.key, v)).flat())];
      parts.push(h("h3", null, "Mẫu foley trộn vào"));
      parts.push(regions.length ? h("div", { class: "sfx-links" }, regions.map((r) => pickButton("foley:" + r))) : h("p", { class: "sfx-note" }, "Không trộn foley: chỉ âm tổng hợp."));
    }
    usesBox.replaceChildren(...parts);
    laneNote.textContent =
      s.source === "cue"
        ? `Dòng thời gian chưa có làn SFX. Trên clip của ${cueOwner}, cue này bắt đầu ở khung ${s.params[0][1].split(" ")[0]}.`
        : "Dòng thời gian chưa có làn SFX: chưa đặt âm lên đó được.";
  }

  // ---- dock ----
  const dockTitle = h("div", { class: "sfx-dock-title" }, "Chọn một âm để đo.");
  const wave = h("canvas", { class: "sfx-canvas", "aria-label": "Dạng sóng", role: "img" });
  const spec = h("canvas", { class: "sfx-canvas", "aria-label": "Phổ", role: "img" });
  const numbers = h("table", { class: "sfx-numbers" });
  o.dock.replaceChildren(
    h("div", { class: "sfx-dock" }, dockTitle, h("div", { class: "sfx-plots" }, h("figure", null, h("figcaption", null, "Dạng sóng"), wave), h("figure", null, h("figcaption", null, "Phổ (20 Hz – 20 kHz)"), spec)), numbers),
  );
  let last: Measurement | null = null;
  const css = (name: string) => getComputedStyle(o.dock).getPropertyValue(name).trim() || "#888";
  function sized(c: HTMLCanvasElement) {
    const r = c.getBoundingClientRect(),
      k = devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * k)),
      hh = Math.max(1, Math.round(r.height * k));
    if (c.width !== w || c.height !== hh) Object.assign(c, { width: w, height: hh });
    const g = c.getContext("2d")!;
    g.clearRect(0, 0, w, hh);
    return { g, w, h: hh, k };
  }
  function draw() {
    if (!last || !o.dock.isConnected || !wave.offsetParent) return;
    const m = last;
    {
      const { g, w, h: H } = sized(wave);
      g.fillStyle = css("--chart-1");
      const n = m.wave.max.length;
      for (let i = 0; i < n; i++) {
        const x = (i / n) * w,
          top = H / 2 - m.wave.max[i] * (H / 2),
          bottom = H / 2 - m.wave.min[i] * (H / 2);
        g.fillRect(x, top, Math.max(1, w / n), Math.max(1, bottom - top));
      }
      g.fillStyle = css("--border");
      g.fillRect(0, H / 2, w, 1);
    }
    {
      const { g, w, h: H, k } = sized(spec);
      const n = m.spectrum.length;
      g.fillStyle = css("--chart-2");
      for (let i = 0; i < n; i++) {
        const v = Math.max(0, 1 + m.spectrum[i] / 60);
        g.fillRect((i / n) * w, H - v * H, Math.max(1, w / n - 1), v * H);
      }
      g.fillStyle = css("--muted-foreground");
      g.font = `${10 * k}px system-ui, sans-serif`;
      for (const [hz, label] of [
        [100, "100 Hz"],
        [1000, "1 kHz"],
        [10000, "10 kHz"],
      ] as const)
        g.fillText(label, (Math.log(hz / 20) / Math.log(1000)) * w + 2 * k, 11 * k);
    }
  }
  new ResizeObserver(draw).observe(o.dock);
  const dbText = (x: number, unit: string) => (Number.isFinite(x) ? measureMeters(x, 1, unit) : "im lặng");
  function showNumbers(s: Sound, v: number, m: Measurement) {
    last = m;
    dockTitle.textContent = `Đo: ${s.label}${s.variants > 1 ? `, biến thể ${v + 1}` : ""} · ${m.sampleRate} Hz`;
    const rows: [string, string, string][] = [
      ["Thời lượng", measureMeters(m.seconds, 3, "s"), "seconds"],
      ["Đỉnh", dbText(m.peakDb, "dBFS"), "peakDb"],
      ["RMS", dbText(m.rmsDb, "dBFS"), "rmsDb"],
      ["To nhất 100 ms", dbText(m.loudest100Db, "dBFS"), "loudest100Db"],
      ["Độ to tích hợp", dbText(m.lufs, "LUFS"), "lufs"],
      ["Độ to tức thời lớn nhất", dbText(m.momentaryMax, "LUFS"), "momentaryMax"],
      ["Hệ số đỉnh", dbText(m.crestDb, "dB"), "crestDb"],
      ["Tương quan trái/phải", m.correlation.toFixed(3), "correlation"],
      ["Trọng tâm phổ", measureMeters(m.centroidHz, 0, "Hz"), "centroidHz"],
      ["Tần số mạnh nhất", measureMeters(m.dominantHz, 0, "Hz"), "dominantHz"],
      ["85 % năng lượng dưới", measureMeters(m.rolloffHz, 0, "Hz"), "rolloffHz"],
    ];
    numbers.replaceChildren(h("caption", null, "Số đo"), h("tbody", null, rows.map(([k, val, key]) => h("tr", { data: { m: key } }, h("th", { scope: "row" }, k), h("td", null, val)))));
    draw();
  }

  // ---- doing ----
  const buffers = new Map<string, AudioBuffer>();
  let voice: AudioVoiceHandle | null = null;
  let measuring = 0;
  async function measureNow(s: Sound, v: number) {
    const token = ++measuring;
    dockTitle.textContent = `Đang đo: ${s.label}…`;
    const m = await measure(renderSound(s, await bank, v));
    if (token === measuring) showNumbers(s, v, m);
    return m;
  }
  const sourceOf = (args: unknown) => {
    const a = (typeof args === "object" && args ? args : { id: args }) as { id?: unknown; variant?: unknown };
    const s = typeof a.id === "string" ? byId.get(a.id) : picked.peek();
    if (!s) throw new Error("no such sound: " + String(a.id));
    const v = typeof a.variant === "number" ? a.variant : s === picked.peek() ? variant.peek() : 0;
    if (!(v >= 0 && v < s.variants)) throw new Error(`${s.id} has ${s.variants} takes, not ${v + 1}`);
    return { s, v };
  };
  const has = () => !!picked.peek();
  commands.add(
    {
      id: "sfx.pick",
      title: "Chọn âm trong Thư viện SFX",
      group: "Thư viện SFX",
      run(id) {
        const s = byId.get(String(id));
        if (!s) throw new Error("no such sound: " + String(id));
        variant.set(0);
        picked.set(s);
        showPicked(s);
        void measureNow(s, 0).catch((e) => (dockTitle.textContent = "Không đo được: " + (e as Error).message));
        list.querySelector<HTMLElement>(`[data-sfx="${CSS.escape(s.id)}"]`)?.scrollIntoView({ block: "nearest" });
      },
    },
    {
      id: "sfx.variant",
      title: "Chọn biến thể của âm",
      group: "Thư viện SFX",
      enabled: has,
      why: () => "chưa chọn âm",
      run(n) {
        const s = picked.peek()!;
        const v = Number(n);
        if (!(v >= 0 && v < s.variants)) return;
        variant.set(v);
        void measureNow(s, v).catch((e) => (dockTitle.textContent = "Không đo được: " + (e as Error).message));
      },
    },
    {
      id: "sfx.play",
      title: "Nghe âm đang chọn",
      group: "Thư viện SFX",
      enabled: has,
      why: () => "chưa chọn âm",
      async run() {
        const { s, v } = sourceOf(undefined);
        combatAudio.unlock();
        if (combatAudio.isMuted) return false;
        const key = s.id + "#" + v;
        let b = buffers.get(key);
        if (!b) {
          const p = renderSound(s, await bank, v);
          b = combatAudio.context().createBuffer(2, p.l.length, p.sr);
          b.copyToChannel(p.l as Float32Array<ArrayBuffer>, 0);
          b.copyToChannel(p.r as Float32Array<ArrayBuffer>, 1);
          buffers.set(key, b);
        }
        voice?.stop(0.02);
        const gain = s.source === "cue" ? 0.9 : Number(s.params.find(([k]) => k === "Âm lượng")?.[1] ?? 1);
        voice = combatAudio.playBuffer(b, 1, gain, 2, "sfx-library");
        return true;
      },
    },
    {
      id: "sfx.stop",
      title: "Dừng âm đang nghe",
      group: "Thư viện SFX",
      run() {
        voice?.stop(0.02);
        voice = null;
      },
    },
    {
      id: "sfx.measure",
      title: "Đo dạng sóng, phổ và độ to của âm",
      group: "Thư viện SFX",
      enabled: () => has(),
      why: () => "chưa chọn âm",
      run(args) {
        const { s, v } = sourceOf(args);
        return measureNow(s, v);
      },
    },
  );
}
