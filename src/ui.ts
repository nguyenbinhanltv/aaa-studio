import * as T from "three";
import { theme } from "./theme";
import { playSlot } from "./sound";
export const $ = (id: string) => document.getElementById(id)!;
const svg = (path: string) =>
  '<svg viewBox="0 0 48 48"><path d="' + path + '"/></svg>';
export function speaker(off = false) {
  $("mute").innerHTML = svg(
    "M6 19H14L24 10V38L14 29H6Z " +
      (off
        ? "M31 19L42 30M31 30L42 19"
        : "M30 17Q37 24 30 31M36 12Q47 24 36 36"),
  );
}
speaker();
export const cooldowns = { Shift: 0.64, Q: 9, E: 4, F: 1, R: 18 };
export type Key = keyof typeof cooldowns;
const icons = [
  "M5 17H23L15 26H7M12 11H28L23 17M9 35L32 10L28 23L43 18L19 40L24 29Z",
  "M6 8L17 16L24 12L31 16L42 8L38 26L31 36L24 41L17 36L10 26ZM7 11L14 23L20 26L15 28L11 26M41 11L34 23L28 26L33 28L37 26M24 17L28 21L24 29L20 21Z M21 34L24 37L27 34",
  "M6 41L16 29L11 24L19 27L40 5L35 19L23 31L26 38L20 34ZM4 34Q1 22 25 10Q8 21 4 34M29 37L43 19Q41 31 29 37",
  "M24 3L28 17L41 8L33 21L45 24L32 28L38 40L27 32L24 45L20 32L9 40L15 27L3 24L16 20L9 8L21 17ZM24 16L28 24L24 32L20 24Z",
  "M23 3Q8 19 22 25Q16 18 34 6Q29 15 38 22Q44 32 30 42Q36 30 25 27Q30 34 16 42Q19 35 10 28Q2 17 15 10L12 22Q14 11 23 3ZM24 18L29 24L24 30L19 24Z",
];
const keys = Object.keys(cooldowns) as Key[];
const buttons = keys.map((key, i) => {
  const el = document.createElement("button");
  el.className = "skill";
  el.title = ["Dodge", "Echo", "Eclipse Ring", "Eclipse Strike", "Blood Eclipse"][i];
  el.innerHTML = svg(icons[i]) + "<i></i><kbd>" + key + "</kbd>";
  $("abilities").append(el);
  return { key, el, mask: el.querySelector("i")!, prev: "", ready: false };
});
export function bind(fn: (key: Key) => void) {
  buttons.forEach((b) => (b.el.onclick = () => fn(b.key)));
}
const v = new T.Vector3();
let msg = 0,
  shown = "";
export function notice(s: string) {
  $("notice").textContent = s;
  msg = 1.1;
}
// Advance both fills on the HUD clock. The delayed layer remains on the same
// compositor surface when the first hit lands or a gauge refills.
const gauges = ["life", "vib", "hpFill", "chargeFill"].map((id, i) => {
  const fill = $(id),
    trail = i < 3 ? document.createElement("b") : null;
  if (trail) {
    trail.className = "drain";
    fill.before(trail);
  }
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
function project(
  id: string,
  height: number,
  enemy: T.Group,
  camera: T.Camera,
  locked: boolean,
) {
  v.copy(enemy.position);
  v.y = height;
  v.project(camera);
  const el = $(id),
    hide = v.z > 1 || (id === "lock" && !locked);
  if (el.hidden !== hide) el.hidden = hide;
  if (hide) return;
  const css =
    "translate(-50%,-50%) translate(" +
    Math.round((1 + v.x) * innerWidth * 0.5) +
    "px," +
    Math.max(36, Math.round((1 - v.y) * innerHeight * 0.5)) +
    "px)" +
    (id === "lock" ? " rotate(45deg)" : "");
  if (placed[id] !== css) el.style.transform = placed[id] = css;
}
const placed: Record<string, string> = {};
export function draw(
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
  aero?:{energy:number,ready:boolean,context:boolean},
  reaper?: number, // Kaede: her Resonance (0-100) fills R; F is only the finisher
) {
  msg -= dt;
  // Only touch styles that actually changed: every write invalidates the HUD.
  const fade = Math.min(1, Math.max(msg * 3, 0)).toFixed(2);
  if (fade !== shown) $("notice").style.opacity = shown = fade;
  project("target", 2.75, enemy, camera, locked);
  project("lock", 1.43, enemy, camera, locked);
  if (indicator.textContent !== warning) indicator.textContent = warning;
  bar(0, life / 100000, dt);
  bar(1, vib / 100, dt);
  bar(2, hp / 12000, dt);
  bar(3, charge / 100, dt);
  $("forte").classList.toggle("full", charge === 100);
  if (oldHP !== hp) {
    oldHP = hp;
    $("health").textContent = hp.toLocaleString("en-US") + " / 12,000";
  }
  for (const b of buttons) {
    const t = aero?.context&&b.key==='E'?0:cd[b.key]
    const dark=reaper!==undefined&&b.key==='F'
    const percent=reaper!==undefined&&b.key==='R'?reaper/100:aero&&b.key==='R'?aero.energy/125:b.key==='F'?(aero?(aero.ready?1:Math.min(.99,charge/100)):charge/100):1
    const f=dark?1:t?t/(aero&&b.key==='R'?25:aero&&b.key==='E'?20:cooldowns[b.key]):1-percent
    const label=dark?'':t>0?t.toFixed(1):f?Math.floor(percent*100)+'%':''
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
    b.mask.style.background =
      "conic-gradient(#060711d9 " + f * 360 + "deg, transparent 0)";
    b.mask.textContent = label;
  }
}
export function colors() {
  $("theme").querySelector("span")!.textContent = theme.name;
  $("hud").style.setProperty("--accent", theme.core);
}
