// Studio v2 G8: the fight's HUD in one module, from src/ui.ts (health, Vibration, cooldowns, the target's mark and the
// lock) and src/roster.ts (Qingxiao's gauges; its fighter cards went with the quick swap on 2026-12-20, R0). Loading
// the module touches nothing on the page: hud() builds the ability row with the Studio kit's h() when the fight calls
// it, and returns the two calls the fight's frame makes, draw() and roster(). Studio v3 B3: the elements it fills are
// page.ts's, found through `$` (packages/core/dom.ts) whether the HUD is in the page or not.
import * as T from "three";
import { playSlot } from "../../../../../packages/audio/sound";
import { $, note } from "../../../../../packages/core/dom";
import { cooldowns, type Key } from "../../../../../packages/runtime/fightstate";
import type { team } from "../../../../../projects/studio-demo/content/practice/team";
import type { YenFighter } from "../../../../../projects/studio-demo/content/practice/ta-hoi-yen";
import { h } from "../../../ui/dom";
import { viewSize } from "../../../../../packages/core/view-size";
// hud.css before roster.css, which overrides a few of its rules (page.ts imports hud.css too).
import "./hud.css";
import "../../../roster.css";

const svg = (path: string) =>
  '<svg viewBox="0 0 48 48"><path d="' + path + '"/></svg>';
const icons = [
  "M5 17H23L15 26H7M12 11H28L23 17M9 35L32 10L28 23L43 18L19 40L24 29Z",
  "M6 8L17 16L24 12L31 16L42 8L38 26L31 36L24 41L17 36L10 26ZM7 11L14 23L20 26L15 28L11 26M41 11L34 23L28 26L33 28L37 26M24 17L28 21L24 29L20 21Z M21 34L24 37L27 34",
  "M6 41L16 29L11 24L19 27L40 5L35 19L23 31L26 38L20 34ZM4 34Q1 22 25 10Q8 21 4 34M29 37L43 19Q41 31 29 37",
  "M24 3L28 17L41 8L33 21L45 24L32 28L38 40L27 32L24 45L20 32L9 40L15 27L3 24L16 20L9 8L21 17ZM24 16L28 24L24 32L20 24Z",
  "M23 3Q8 19 22 25Q16 18 34 6Q29 15 38 22Q44 32 30 42Q36 30 25 27Q30 34 16 42Q19 35 10 28Q2 17 15 10L12 22Q14 11 23 3ZM24 18L29 24L24 30L19 24Z",
];
/** The HUD of the fight. `press` is a skill button's click. */
export function hud(t: ReturnType<typeof team>, press: (key: Key) => void) {
  // ---- src/ui.ts ----
  const keys = Object.keys(cooldowns) as Key[];
  const buttons = keys.map((key, i) => {
    const el = h("button", { class: "skill", title: ["Dodge", "Echo", "Severing Note", "Ephemeral Transcendence", "Thiên Sương Vạn Kiếm"][i] });
    el.innerHTML = svg(icons[i]) + "<i></i><kbd>" + key + "</kbd>";
    $("abilities").append(el);
    return { key, el, mask: el.querySelector("i")!, prev: "", ready: false };
  });
  buttons.forEach((b) => (b.el.onclick = () => press(b.key)));
  const v = new T.Vector3();
  let shown = "";
  // Advance both fills on the HUD clock. The delayed layer remains on the same
  // compositor surface when the first hit lands or a gauge refills.
  const gauges = ["life", "vib", "hpFill"].map((id) => {
    const fill = $(id),
      trail = h("b", { class: "drain" });
    fill.before(trail);
    return { fill, trail, value: -1, back: 1, delay: 0 };
  });
  function bar(i: number, percent: number, dt: number) {
    const g = gauges[i];
    if (g.value !== percent) {
      g.fill.style.transform = "scaleX(" + percent + ")";
      if (g.trail) {
        if (g.value < percent) {
          g.back = percent;
          g.trail.style.transform = g.fill.style.transform;
        } else g.delay = 0.15;
      }
      g.value = percent;
    }
    if (!g.trail || g.back <= percent) return;
    if (g.delay > 0) {
      g.delay -= dt;
      return;
    }
    g.back = percent + (g.back - percent) * Math.exp(-dt * 13);
    if (g.back - percent < 0.002) g.back = percent;
    g.trail.style.transform = "scaleX(" + g.back + ")";
  }
  const indicator = $("target").querySelector("em")!;
  let oldHP = -1;
  const placed: Record<string, string> = {};
  function project(id: string, height: number, enemy: T.Group, camera: T.Camera, locked: boolean) {
    v.copy(enemy.position);
    v.y = height;
    v.project(camera);
    const el = $(id),
      hide = v.z > 1 || (id === "lock" && !locked);
    if (el.hidden !== hide) el.hidden = hide;
    if (hide) return;
    // Studio v2 L9: in the picture's px; #hud lies over the canvas (the viewport cell, or the window on ?qa).
    const view = viewSize();
    const css =
      "translate(-50%,-50%) translate(" +
      Math.round((1 + v.x) * view.width * 0.5) +
      "px," +
      Math.max(36, Math.round((1 - v.y) * view.height * 0.5)) +
      "px)" +
      (id === "lock" ? " rotate(45deg)" : "");
    if (placed[id] !== css) el.style.transform = placed[id] = css;
  }
  function draw(
    dt: number,
    camera: T.Camera,
    enemy: T.Group,
    locked: boolean,
    life: number,
    vib: number,
    hp: number,
    charge: number,
    cd: typeof cooldowns,
    warning: string,
    aero?: { energy: number; ready: boolean; context: boolean },
  ) {
    note.left -= dt;
    // Only touch styles that actually changed: every write invalidates the HUD.
    const fade = Math.min(1, Math.max(note.left * 3, 0)).toFixed(2);
    if (fade !== shown) $("notice").style.opacity = shown = fade;
    project("target", 2.75, enemy, camera, locked);
    project("lock", 1.43, enemy, camera, locked);
    if (indicator.textContent !== warning) indicator.textContent = warning;
    bar(0, life / 100000, dt);
    bar(1, vib / 100, dt);
    bar(2, hp / 12000, dt);
    if (oldHP !== hp) {
      oldHP = hp;
      $("health").textContent = hp.toLocaleString("en-US") + " / 12,000";
    }
    for (const b of buttons) {
      const t = aero?.context && b.key === "E" ? 0 : cd[b.key];
      const percent = aero && b.key === "R" ? aero.energy / 125 : b.key === "F" ? (aero ? (aero.ready ? 1 : Math.min(0.99, charge / 100)) : charge / 100) : 1;
      const f = t ? t / (aero && b.key === "R" ? 25 : aero && b.key === "E" ? 20 : cooldowns[b.key]) : 1 - percent;
      const label = t > 0 ? t.toFixed(1) : f ? Math.floor(percent * 100) + "%" : "";
      if (label === b.prev && b.el.dataset.init) continue;
      const wasInit = !!b.el.dataset.init;
      const nowReady = !f;
      if (wasInit && nowReady && !b.ready && (b.key === "F" || b.key === "R")) {
        playSlot("sfx_ui_skill_ready", b.key === "R" ? 1.08 : 0.96, 0.72);
      }
      b.ready = nowReady;
      b.el.dataset.init = "1";
      b.prev = label;
      b.el.classList.toggle("ready", nowReady);
      b.mask.style.background = "conic-gradient(#060711d9 " + f * 360 + "deg, transparent 0)";
      b.mask.textContent = label;
    }
  }

  // ---- src/roster.ts ----
  const s = t.s;
  $("fighter").textContent = "Qingxiao";
  const bars = $("twin").querySelectorAll("i");
  const set = (el: Element, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };
  // cleanup-r1: write only changes. A style or title is written only when its value differs from the last one.
  const last = new WeakMap<Element, Record<string, string>>();
  const put = (el: Element, k: string, v: string) => {
    let r = last.get(el);
    if (!r) last.set(el, (r = {}));
    if (r[k] === v) return;
    r[k] = v;
    const e = el as HTMLElement;
    if (k === "title") e.title = v;
    else if (k === "transform") e.style.transform = v;
    else e.style.setProperty(k, v);
  };
  let swordMode = false;
  function roster(yen: YenFighter | null) {
    if (swordMode !== !!yen) {
      swordMode = !!yen;
      $("hud").classList.toggle("xuyen-vu", swordMode);
      set($("fighter"), yen ? "Tạ Hồi Yến" : "Qingxiao");
      $("hearts").hidden = swordMode;
      $("abilities").style.display = yen ? "none" : "";
    }
    if (yen) {
      const hit = yen.damage ? "  ·  " + yen.damage : "";
      set($("teamAura"), yen.label + hit + (yen.total ? "  ·  Tổng " + yen.total : ""));
      return;
    }
    const status = [];
    if (s.aura > 0) status.push("Aero Aura " + Math.ceil(s.aura) + "s");
    if (s.clarity > 0) status.push("Heaven's Clarity " + Math.ceil(s.clarity) + "s");
    if (s.erosion) status.push("Erosion ×" + s.erosion);
    set($("teamAura"), status.join("  ·  "));
    {
      set($("qin"), "Qin Heart  " + s.heart);
      set($("cadence"), s.cadence + "  Sword Cadence");
      set($("stance"), s.trans ? (s.steps >= 4 ? "Heaven’s Reckoning  ·  F" : "Transcendence   " + s.steps + " / 4") : s.form + "  ·  " + (s.flight ? "Sword Flight" : t.ascendant ? "Ascendant" : "Formless Heart Sword"));
      set($("power"), "STA  " + Math.floor(s.sta) + "     ·     Energy  " + s.energy + " / 125");
      $("flight").hidden = !s.flight;
      if (s.flight) {
        set($("flight"), "Flight Qi   " + Math.ceil(s.qi));
        put($("flight"), "--qi", s.qi + "%");
      } // cleanup-r1: flight
      put(bars[0], "transform", "scaleX(" + s.heart / 100 + ")");
      put(bars[1], "transform", "scaleX(" + s.cadence / 100 + ")");
    }
  }
  return { draw, roster };
}

/**
 * The HUD's part of the camera's frame, out of view() (src/main.ts): `#hud.defeated` while the target is down.
 * fightView() (packages/core/camera-rig.ts) calls it once a frame. The letterbox and the HUD's fade under a sequence went
 * with the boss cutscenes on 2026-12-20 (R0).
 */
export function hudChrome(S: { readonly life: number }) {
  return () => {
    $("hud").classList.toggle("defeated", S.life <= 0);
  };
}
