// The character studio at /studio: the game's engine with a viewer's shell.
// Loaded on demand from src/main.ts (studio-2), so the game itself carries
// none of it. Plan: work/studio/PLAN.md.
import * as T from "three";
import "./studio.css";
import { studioCamera, type Safe, type Shot, type Subject } from "./camera";
import { studioStage, type Backdrop } from "./stage";
import { studioNotes, type Note } from "./notes";
import { timeline, type Clip } from "./timeline";
import { FX, type Fx } from "./fxlist";
import { WEAPONS, weaponStand } from "./weapons";
import { studioGuide } from "./guide";
import { toast } from "./toast";
import { itemTree } from "./tree";
import { vietnamese } from "./words";

/** What src/main.ts hands the studio. */
export interface StudioHost {
  scene: T.Scene;
  canvas: HTMLCanvasElement;
  /** The active fighter's ground position (moves with whoever is out). */
  pos: T.Vector3;
  /** Rin's rig root: its rotation is the active fighter's facing. */
  hero: T.Object3D;
  /** The active fighter's head bone, for the portrait. */
  head(): T.Object3D;
  /** The Torii arena's own objects. */
  arena: T.Object3D[];
  /** Who is out: 0 Rin, 1 Qingxiao, 2 Kaede. */
  active(): number;
  /** Rin's form: 0 base, 1 Sovereign. */
  form(): number;
  /** Put a fighter out and, for Rin, hold a form. */
  pick(index: number, sovereign: boolean): void;
  /** Stand the fighter clean: no effects, flight or Transcendence left from before. */
  settle(): void;
  /** The old inspector's clip demos ("idle", "combo1", ...). */
  preview(kind: string): void;
  /** Take over (or give back) the game camera. */
  view(frame: ((dt: number, eye: T.Vector3, look: T.Vector3, v: { fov: number }) => void) | null): void;
  /** Hide the boss. */
  solo(on: boolean): void;
  /** Playback rate (0 stops time); without an argument, just read it. */
  rate(r?: number): number;
  /** What the active fighter is playing: clip name, seconds in, length. */
  clip(): { name: string; t?: number; dur?: number };
  /** Every clip of the active fighter. */
  clips(): Clip[];
  /** Start one of them from its first frame. */
  playClip(name: string): void;
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void;
  /** Hold the fighter where it stands (no root motion). */
  inPlace(on: boolean): void;
  /** A game input, cooldown and charge refilled. */
  press(a: string): void;
  /** Stand the construct in front of the fighter as a target. */
  dummy(on: boolean): void;
  /** The active fighter comes in on a full Concerto. */
  entrance(): void;
  /** Kaede's scythe alone, for the weapon stand. */
  scythe(): T.Object3D;
  /** Boss mode: show this boss alone (the fighter stands back), or end it. */
  boss(kind: "tacet" | "fox" | null): void;
  /** Start one attack of the boss's fight clock: parried (gold) or dodged (red). */
  attack(parry: boolean): void;
  /** The fight's attack clock: the telegraph runs 2.25 s .. 3.14 s. */
  clock: number;
  /** The boss's group (the construct, Suhsin's duel body inside it). */
  enemy: T.Object3D;
  /** Where the boss stands. */
  target: T.Vector3;
  /** A cutscene is playing (Esc skips it). */
  busy(): boolean;
  /** After the victory scene: the fight is on again (nothing if it was not won). */
  rematch(): void;
}

type ItemId = "rin" | "sov" | "qing" | "kaede" | "suhsin" | "colossus" | "tacet" | `w:${string}`;
interface Item {
  id: ItemId;
  group: string;
  name: string;
  sub: string;
  /** Lowest and highest point and width (m) of the full shot; `low` and `high` are world heights. */
  box: [low: number, high: number, wide: number];
}
const ITEMS: Item[] = [
  { id: "rin", group: "Nhân vật", name: "Rin", sub: "Dạng thường", box: [0, 1.66, 1.4] },
  { id: "sov", group: "Nhân vật", name: "Rin", sub: "Sovereign", box: [0, 1.66, 1.4] },
  { id: "qing", group: "Nhân vật", name: "Qingxiao", sub: "Kiếm khách", box: [0, 1.7, 1.4] },
  { id: "kaede", group: "Nhân vật", name: "Kaede", sub: "Lưỡi hái", box: [0, 2.15, 3.7] }, // her scythe stands over her shoulder
  { id: "suhsin", group: "Boss", name: "Suhsin", sub: "Hồ ly", box: [0.2, 2.3, 2.7] },
  { id: "colossus", group: "Boss", name: "Suhsin", sub: "Dạng khổng lồ", box: [-1.5, 20, 14] },
  { id: "tacet", group: "Boss", name: "Tacet Construct", sub: "Đòn và cảnh", box: [0.2, 2.4, 2.2] },
];
for (const w of WEAPONS) ITEMS.push({ id: `w:${w.id}`, group: "Vũ khí", name: w.name, sub: w.sub, box: [0, 1, 0.5] });
// Keys 1, 2, 3: the game's squad order.
const SQUAD: ItemId[] = ["rin", "qing", "kaede"];
const BOSSES: ItemId[] = ["suhsin", "colossus", "tacet"];
// Suhsin's studio handle (src/foxboss.ts, studio-6).
interface FoxStudio {
  pose(clip: string | null, big?: boolean): void;
  readonly held: { clip: string; t: number; giant: boolean; run: boolean } | null;
  seek(t: number): void;
  run(on: boolean): void;
  next(name: string): void;
  clips(big: boolean): { name: string; dur: number; loop: boolean }[];
  head(big: boolean): T.Object3D;
}
const fox = () =>
  (window as unknown as { __fox?: { studio: FoxStudio; colossal: T.Object3D } }).__fox;
// The construct's two strikes, as clips of its fight clock.
const STRIKES: Clip[] = [
  { name: "Strike_Parry", dur: 1.25 },
  { name: "Strike_Dodge", dur: 1.25 },
];

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls = "",
  text = "",
) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

export function mount(host: StudioHost) {
  const root = document.documentElement;
  root.classList.add("studio-shell");
  document.title = "Vesper · Studio";
  const headAt = new T.Vector3();
  let item = ITEMS[0];
  const giantAt = new T.Vector3(),
    between = new T.Vector3();
  const isBoss = (it = item) => BOSSES.includes(it.id);
  const weaponOf = (it = item) => (it.id.startsWith("w:") ? WEAPONS.find((w) => "w:" + w.id === it.id) : undefined);
  const stand = weaponStand(host.scene, host.scythe);
  const fxOf = (it = item): Fx[] => {
    const w = weaponOf(it);
    if (w?.hand) {
      const [to, fx, label] = w.hand;
      return [{ id: "hand", name: label, how: "Chuyển sang nhân vật", steps: [[0, () => handOff(to as ItemId, fx)]] }];
    }
    return (FX as Record<string, Fx[]>)[it.id] ?? [];
  };
  const subject: Subject = {
    get at() {
      if (weaponOf()) return stand.at;
      if (item.id === "colossus") return fox()?.colossal.getWorldPosition(giantAt) ?? host.target;
      // With the target dummy out, the middle of the two.
      return isBoss() ? host.target : dummyOn ? between.copy(host.pos).lerp(host.target, 0.5) : host.pos;
    },
    head() {
      if (weaponOf()) return stand.at.y + stand.size.hilt;
      if (item.id === "tacet") return host.target.y + 2;
      if (isBoss()) {
        const h = fox()?.studio.head(item.id === "colossus");
        if (h) return h.getWorldPosition(headAt).y + (item.id === "colossus" ? 1.5 : 0.1);
      }
      host.head().getWorldPosition(headAt);
      // Qingxiao's head joint sits lower in her skull than Rin's.
      return headAt.y + (host.active() ? 0.13 : 0.06);
    },
    box() {
      if (weaponOf()) return { low: stand.at.y + 0.2, high: stand.at.y + stand.size.tall, wide: stand.size.wide };
      const [low, high, wide] = item.box;
      // With the target dummy out, stand back to see both.
      return dummyOn && !isBoss() ? { low: low - 0.5, high: high + 0.9, wide: 4.4 } : { low, high, wide };
    },
    // The giant's face is twelve times the size of a fighter's.
    near: () => (item.id === "colossus" ? 11 : item.id === "tacet" ? 2.6 : isBoss() ? 1.3 : 0.95),
    facing: () => {
      if (weaponOf()) return 0;
      if (item.id === "colossus") return fox()?.colossal.rotation.y ?? 0;
      if (isBoss()) return host.enemy.rotation.y;
      // With the dummy out, three-quarter on: it stands in front of her.
      return host.hero.rotation.y + (dummyOn ? 1.15 : 0);
    },
  };
  // The window minus the panels, kept up to date by fit() below.
  const safe: Safe = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const cam = studioCamera(host.canvas, subject, () => safe),
    stage = studioStage(host.scene, host.arena);
  // Set up below, once the shell exists.
  let tl: ReturnType<typeof timeline> | null = null;
  let markKey = "";
  host.view((dt, eye, look, v) => {
    // Only runs between cutscenes: a won fight is over, the studio is not.
    host.rematch();
    tl?.frame();
    // Timeline ticks follow the clip and the notes.
    const key = (tl?.clip ?? "") + "|" + (notes?.notes ?? []).map((n) => n.id + n.status).join();
    if (key !== markKey) {
      markKey = key;
      marks();
      tree.counts((id) => (notes?.notes ?? []).filter((n) => n.item === id && n.status !== "done").length);
    }
    cam.frame(dt, eye, look, v);
  });

  // ---- Guide and keys -------------------------------------------------------
  const guide = studioGuide();
  const helpButton = document.getElementById("help") as HTMLButtonElement;
  helpButton.title = "Hướng dẫn studio (?)";
  helpButton.setAttribute("aria-label", "Hướng dẫn studio");
  helpButton.onclick = () => guide.toggle();
  // Ahead of the notes' and timeline's keys, and of the game's.
  addEventListener(
    "keydown",
    (e) => {
      const t = e.target as HTMLElement | null,
        typing = t?.tagName === "TEXTAREA" || (t?.tagName === "INPUT" && (t as HTMLInputElement).type === "text"),
        take = () => {
          e.preventDefault();
          e.stopImmediatePropagation();
        };
      if (e.code === "Escape") {
        // The note's own box handles Esc; a cutscene is the game's to skip.
        if (t?.tagName === "TEXTAREA" || (host.busy() && !guide.shown && !notes.writing)) return;
        take();
        if (e.repeat) return;
        if (notes.writing) notes.close();
        else if (guide.shown) guide.close();
        else if (tree.clear()) return;
        else if (open) show("");
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!notes.writing && (e.code === "KeyH" || e.key === "?")) {
        take();
        if (!e.repeat) guide.toggle();
        return;
      }
      // Nothing reaches the stage from behind a card.
      if (guide.shown || notes.writing) {
        e.stopImmediatePropagation();
        return;
      }
      // The game would swap fighters behind the tree's back. (Shift+2, Shift+3: cutscenes.)
      const n = ["Digit1", "Digit2", "Digit3"].indexOf(e.code);
      if (n >= 0 && !e.shiftKey && !host.busy()) {
        take();
        if (!e.repeat && item.id !== SQUAD[n]) choose(ITEMS.find((i) => i.id === SQUAD[n])!);
      }
    },
    true,
  );

  // ---- Shell ----------------------------------------------------------------
  const shell = el("div");
  shell.id = "studio";
  const title = el("header", "st-title"),
    titleName = el("strong"),
    titleSub = el("span");
  title.append(el("i", "st-mark"), titleName, titleSub);

  const tree = itemTree(ITEMS, (id) => choose(ITEMS.find((i) => i.id === id)!));

  const hints = el("div", "st-hints");
  hints.innerHTML = "<span>↔ Kéo để xoay</span><span>◎ Cuộn để zoom</span>";

  const bar = el("div", "st-bar");
  const shots: [Shot, string][] = [
    ["full", "Toàn thân"],
    ["portrait", "Chân dung"],
    ["back", "Phía sau"],
  ];
  const shotButtons = new Map<Shot, HTMLButtonElement>();
  for (const [s, label] of shots) {
    const b = el("button", "", label);
    b.dataset.shot = s;
    b.onclick = () => {
      cam.setShot(s);
      sync();
    };
    shotButtons.set(s, b);
    bar.append(b);
  }
  const spin = el("button", "", "⟳ Xoay");
  spin.dataset.act = "spin";
  spin.onclick = () => {
    cam.spin = !cam.spin;
    sync();
  };
  bar.append(spin);

  // Right-hand drawers. The old panel's sections move in whole, so their ids
  // and the handlers src/main.ts gave them keep working.
  const drawers = el("div", "st-drawers");
  const tabs = el("div", "st-tabs"),
    body = el("div", "st-body");
  drawers.append(tabs, body);
  const panes = new Map<string, HTMLElement>();
  let open = "";
  function pane(name: string) {
    const t = el("button", "", name),
      p = el("section");
    p.dataset.pane = name;
    p.hidden = true;
    t.onclick = () => show(open === name ? "" : name);
    t.dataset.tab = name;
    tabs.append(t);
    body.append(p);
    panes.set(name, p);
    return p;
  }
  function show(name: string) {
    open = name;
    for (const [n, p] of panes) p.hidden = n !== name;
    for (const t of tabs.children) (t as HTMLElement).classList.toggle("on", (t as HTMLElement).dataset.tab === name);
    body.hidden = !name;
  }
  const move = (p: HTMLElement, ids: string[]) => {
    for (const id of ids) {
      const n = document.getElementById(id);
      if (n) p.append(n);
    }
  };
  vietnamese();
  const anim = pane("Hoạt ảnh");
  const fx = pane("VFX");
  const fxHead = el("div", "chips st-fxhead"),
    fxList = el("div", "st-fxlist"),
    again = el("button", "", "↻ Phát lại"),
    target = el("button", "", "◎ Mục tiêu");
  again.dataset.act = "again";
  target.dataset.act = "dummy";
  target.title = "Đặt Tacet Construct trước mặt làm hình nộm (không đánh trả, không gục)";
  fxHead.append(again, target);
  fx.append(fxHead, fxList);
  const scene = pane("Cảnh");
  const backdrop = el("div", "chips st-backdrop");
  const backdrops: [Backdrop, string][] = [
    ["studio", "Nền studio"],
    ["arena", "Đấu trường"],
  ];
  for (const [b, label] of backdrops) {
    const n = el("button", "", label);
    n.dataset.backdrop = b;
    n.onclick = () => {
      setBackdrop(b);
    };
    backdrop.append(n);
  }
  scene.append(backdrop);
  const look = el("div", "chips");
  move(look, ["mapBloom", "mapQuality"]);
  scene.append(look);
  // The game's own controls (Combat Test, Reset, palette, bosses, Fox stages,
  // cutscenes) all need the arena: they live here.
  const fight = el("div", "st-fight");
  move(fight, ["test", "reset", "theme", "bossPick", "foxDebug", "scenes"]);
  scene.append(fight);
  // C and the palette button go round all four of Rin's palettes. In the game
  // her kit's own one (Azure Tempest) covers the rest, so C shows nothing there.
  const themeButton = fight.querySelector<HTMLButtonElement>("#theme")!,
    nextPalette = themeButton.onclick as () => void;
  themeButton.onclick = () => {
    const now = themeButton.querySelector("span")!.textContent,
      azure = () => document.getElementById("kitPalette")?.click();
    if (now === "Azure Tempest") return azure();
    nextPalette();
    if (now === "Spectro") azure();
  };
  const audio = pane("Âm thanh");
  move(audio, ["audioMix"]);
  const notePane = pane("Ghi chú");
  for (const n of audio.querySelectorAll("details")) n.open = true;
  body.hidden = true;

  const noteButton = el("button", "st-notebtn", "✎ Ghi chú");
  noteButton.title = "Ghi chú tại khung hình này (N)";
  const tbar = el("div", "st-timeline");
  // One bar: the camera's shots, then the clip's timeline.
  tbar.append(bar);
  shell.append(title, noteButton, tree.root, hints, tbar, drawers);
  // The construct's strike playing, for the timeline.
  let strike = "";
  const nowOf = (): { name: string; t?: number; dur?: number } => {
    if (weaponOf()) return { name: "" };
    if (item.id === "tacet") {
      const c = host.clock;
      return c >= 2 ? { name: strike, t: c - 2, dur: 1.25 } : { name: strike || "Idle" };
    }
    if (isBoss()) {
      const h = fox()?.studio.held;
      if (!h) return { name: "Fox_Idle_Float" };
      const c = fox()!.studio.clips(h.giant).find((x) => x.name === h.clip);
      const dur = c?.dur ?? 1;
      return { name: h.clip, t: c?.loop ? h.t % dur : Math.min(h.t, dur), dur };
    }
    return host.clip();
  };
  tl = timeline(
    {
      clips: () => {
        if (weaponOf()) return [];
        if (item.id === "tacet") return STRIKES;
        if (isBoss()) return fox()?.studio.clips(item.id === "colossus") ?? [];
        return host.clips();
      },
      play: (name: string) => {
        if (weaponOf()) return;
        if (item.id === "tacet") {
          strike = name;
          host.attack(name === "Strike_Parry");
        } else if (isBoss()) fox()?.studio.pose(name, item.id === "colossus");
        else host.playClip(name);
      },
      now: nowOf,
      seek: (t: number) => {
        if (weaponOf()) return;
        if (item.id === "tacet") host.clock = 2 + Math.min(t, 1.13);
        else if (isBoss()) fox()?.studio.seek(t);
        else host.seek(t);
      },
      rate: host.rate,
      inPlace: (on: boolean) => {
        if (!isBoss()) host.inPlace(on);
      },
    },
    anim,
    tbar,
  );
  document.body.append(shell);
  // Where the subject may stand: right of the tree, above the bar, left of an open drawer.
  function fit() {
    const drawer = body.getBoundingClientRect();
    safe.left = tree.root.getBoundingClientRect().right + 12;
    safe.right = (drawer.width ? drawer.left : innerWidth) - 12;
    safe.top = 26;
    safe.bottom = tbar.getBoundingClientRect().top - 10;
  }
  const watch = new ResizeObserver(fit);
  for (const n of [shell, tree.root, tbar, body]) watch.observe(n);
  fit();

  // ---- VFX ------------------------------------------------------------------
  let lastFx: Fx | null = null,
    dummyOn = false,
    // The user's own choice; an entry that needs the target brings it out for itself.
    wanted = false;
  function setDummy(on: boolean) {
    if (on === dummyOn) return;
    dummyOn = on;
    host.dummy(on);
    clean();
  }
  const timers: number[] = [];
  const fxHost = {
    press: host.press,
    // On the strikes' own clock, not the wall's: hitstop, slow motion or a
    // stalled frame would otherwise lose the last one.
    string(n: number) {
      let last = nowOf().name,
        struck = 0,
        wait = 0,
        tries = 600;
      const beat = () => {
        const c = nowOf();
        if (c.t !== undefined && c.name !== last) {
          last = c.name;
          struck++;
          wait = 0.34;
        }
        if (struck >= n || !tries--) return;
        if (!struck ? tries % 12 === 11 : (c.t ?? 9) >= wait) {
          host.press("attack");
          wait = (c.t ?? 0) + 0.1;
        }
        timers.push(window.setTimeout(beat, 16));
      };
      beat();
    },
    preview: host.preview,
    entrance: host.entrance,
    foxAttack(name: string, parry: boolean) {
      fox()?.studio.pose(null);
      fox()?.studio.next(name);
      host.attack(parry);
    },
    strike(parry: boolean) {
      // Through the timeline, so its bar follows the strike.
      tl?.pick(parry ? "Strike_Parry" : "Strike_Dodge");
    },
    click(id: string) {
      // "scene-<name>": one of the old cutscene buttons.
      if (id.startsWith("scene-"))
        document.querySelector<HTMLElement>(`[data-scene="${id.slice(6)}"]`)?.click();
      else document.getElementById(id)?.click();
    },
  };
  function runFx(f: Fx) {
    lastFx = f;
    // Every entry starts from the same stance, whatever was played before it.
    if (!isBoss() && !weaponOf()) {
      host.preview("idle");
      host.settle();
      setDummy(wanted || !!f.target);
    }
    // The move plays on its own: no clip held or looped over it.
    if (isBoss()) fox()?.studio.pose(item.id === "colossus" ? "Colossal_Cradle_Orb" : null, true);
    tl?.reset();
    for (const t of timers.splice(0)) clearTimeout(t);
    // Steps are in game seconds: slow motion stretches them.
    const scale = 1 / Math.max(0.05, tl?.speed ?? 1);
    for (const [at, run] of f.steps)
      timers.push(window.setTimeout(() => run(fxHost), at * 1000 * scale));
    if (f.toSovereign)
      timers.push(
        window.setTimeout(() => {
          // The form is on: show it as the Sovereign item, held.
          item = ITEMS.find((i) => i.id === "sov")!;
          host.pick(0, true);
          tl?.reset();
          sync();
        }, 400),
      );
    root.dataset.studioFx = f.id;
    drawFx();
  }
  function drawFx() {
    fxList.replaceChildren();
    for (const f of fxOf()) {
      const b = el("button", "st-fx");
      b.dataset.fx = f.id;
      b.append(el("span", "", f.name), el("em", "", f.how));
      b.classList.toggle("on", lastFx === f);
      b.onclick = () => runFx(f);
      fxList.append(b);
    }
    again.disabled = !lastFx || !fxOf().includes(lastFx);
    target.classList.toggle("on", dummyOn);
    target.disabled = isBoss() || !!weaponOf();
  }
  again.onclick = () => lastFx && runFx(lastFx);
  target.onclick = () => {
    wanted = !dummyOn;
    setDummy(wanted);
    drawFx();
  };

  // ---- State ----------------------------------------------------------------
  function sync() {
    titleName.textContent = item.name;
    titleSub.textContent = item.sub;
    tree.select(item.id);
    for (const [s, b] of shotButtons) b.classList.toggle("on", s === cam.shot);
    spin.classList.toggle("on", cam.spin);
    for (const b of backdrop.children)
      (b as HTMLElement).classList.toggle("on", (b as HTMLElement).dataset.backdrop === stage.mode);
    root.dataset.studioItem = item.id;
    root.dataset.studioShot = cam.shot;
    notes?.refresh();
    marks();
  }
  // Ticks on the timeline where this clip has notes.
  function marks() {
    const c = tl?.clip;
    tl?.markers(
      (notes?.notes ?? [])
        .filter((n) => n.item === item.id && n.clip === c && n.t !== undefined && n.status !== "done")
        .map((n) => n.t!),
    );
  }
  let weaponShown = false;
  /** Show only what the item needs: nothing else stands in the background. */
  function clean() {
    const bare = stage.mode === "studio",
      w = !!weaponOf();
    // The colossal stands far back: the duel body would block it.
    host.solo(item.id === "colossus" || (bare && !isBoss() && !dummyOn) || (bare && w));
    stage.floor(!w);
    // High above the turntable, so nobody stands behind a weapon.
    const y = bare ? 300 : 0;
    // A weapon's stage is far from the fighters': cut, do not fly there.
    if (w !== weaponShown || (w && stand.at.y !== y)) cam.cut();
    if (w) stand.lift(y);
    weaponShown = w;
  }
  function setBackdrop(b: Backdrop) {
    stage.set(b);
    clean();
    sync();
  }
  function handOff(to: ItemId, fx: string) {
    choose(ITEMS.find((i) => i.id === to)!);
    setTimeout(() => {
      const f = fxOf().find((x) => x.id === fx);
      if (f) runFx(f);
    }, 600);
  }
  function choose(it: Item) {
    // A move still being played out belongs to the item before.
    for (const t of timers.splice(0)) clearTimeout(t);
    const wasBoss = isBoss();
    const w = weaponOf(it);
    void stand.show(w ?? null).then(() => cam.setShot(cam.shot));
    item = it;
    strike = "";
    if (isBoss(it)) {
      host.boss(it.id === "tacet" ? "tacet" : "fox");
      fox()?.studio.pose(it.id === "colossus" ? "Colossal_Cradle_Orb" : null, true);
      clean();
    } else {
      if (wasBoss) {
        fox()?.studio.pose(null);
        host.boss(null);
      }
      if (w) {
        // The weapon has the shot to itself; the fighter waits at home.
        host.preview("idle");
        clean();
        lastFx = null;
        drawFx();
        sync();
        return;
      }
      clean();
      host.pick(Math.max(0, SQUAD.indexOf(it.id)), it.id === "sov");
      host.preview("idle");
      host.settle();
    }
    tl?.reset();
    lastFx = null;
    dummyOn = wanted && !isBoss();
    if (!isBoss()) host.dummy(dummyOn);
    clean();
    drawFx();
    cam.setShot(cam.shot === "back" ? "back" : cam.shot);
    sync();
  }
  // ---- Notes ----------------------------------------------------------------
  let frozenAt = 1;
  const notes = studioNotes(
    {
      canvas: host.canvas,
      where() {
        const c = nowOf();
        return {
          item: item.id,
          itemName: item.name + " · " + item.sub,
          clip: c.name,
          t: c.t !== undefined ? +c.t.toFixed(3) : undefined,
          frame: c.t !== undefined ? Math.round(c.t * 30) : undefined,
          speed: tl?.speed ?? (frozenAt || host.rate()),
          backdrop: stage.mode,
          palette: document.querySelector("#theme span")?.textContent ?? "",
          camera: cam.state(),
        };
      },
      freeze(on) {
        if (on) {
          frozenAt = host.rate();
          host.rate(0);
        } else {
          host.rate(frozenAt);
          frozenAt = 0;
        }
      },
      restore(n: Note) {
        const it = ITEMS.find((i) => i.id === n.item);
        if (it && it !== item) choose(it);
        if (n.backdrop === "studio" || n.backdrop === "arena") {
          setBackdrop(n.backdrop);
        }
        if (n.camera) cam.restore(n.camera as ReturnType<typeof cam.state>);
        if (n.clip && n.clip !== "Idle_Graceful" && (n.clip !== "Idle" || n.t !== undefined) && tl?.pick(n.clip) && n.t !== undefined) tl.seek(n.t);
        sync();
        toast("Về chỗ ghi chú " + n.id);
      },
    },
    notePane,
    () => tabs.querySelector('[data-tab="Ghi chú"]'),
  );
  frozenAt = 0;
  noteButton.onclick = () => void notes.open();

  // The studio opens on a bare stage with Rin.
  stage.set("studio");
  host.solo(true);
  const first = new URLSearchParams(location.search).get("item") as ItemId | null;
  choose(ITEMS.find((i) => i.id === first) ?? ITEMS[0]);
  // For tests and tools.
  Object.assign(window, {
    __studio: {
      choose: (id: ItemId) => choose(ITEMS.find((i) => i.id === id)!),
      shot: (s: Shot) => (cam.setShot(s), sync()),
      backdrop: (b: Backdrop) => setBackdrop(b),
      fx: (id: string) => {
        const f = fxOf().find((x) => x.id === id);
        if (f) runFx(f);
        return !!f;
      },
      dummy: (on: boolean) => {
        wanted = on;
        setDummy(on);
        drawFx();
      },
      spin: (on: boolean) => ((cam.spin = on), sync()),
      weapon: () => ({ visible: stand.holder.visible, ...stand.size }),
      notes,
      tl,
      safe,
      now: nowOf,
      view: () => ({
        eye: cam.seen.eye.toArray(),
        target: cam.seen.target.toArray(),
        at: subject.at.toArray(),
        box: subject.box(),
      }),
      state: () => ({
        item: item.id,
        shot: cam.shot,
        backdrop: stage.mode,
        active: host.active(),
        form: host.form(),
        cam: cam.state(),
        pos: [+host.pos.x.toFixed(3), +host.pos.z.toFixed(3)],
      }),
    },
  });
}
