// Studio v2 G8: the fight's HUD in one module, from src/ui.ts (health, Vibration, the target's mark and the lock).
// Since 2026-12-21 the fighter is the stand-in (projects/studio-demo/content/practice/stand-in.ts): no skills, so no
// ability row or cooldowns, and no gauges (Qingxiao's went with her, as src/roster.ts's fighter cards went with the quick
// swap on 2026-12-20, R0); the caption names it, or Tạ Hồi Yến when she fights. Loading the module touches nothing on the
// page: hud() returns the two calls the fight's frame makes, draw() and roster(). Studio v3 B3: the elements it fills are
// page.ts's, found through `$` (projects/studio-demo/runtime/hud/dom.ts) whether the HUD is in the page or not.
import * as T from "three";
import { $, note } from "../../../runtime/hud/dom";
import type { PracticeFighter } from "../../../../../packages/project-api/practice";
import { h } from "../../../../../packages/project-api/elements";
import { viewSize } from "../../../../../packages/core/view-size";
import "./hud.css";

/** The fighter's name in the HUD's caption. */
const FIGHTER = "Đấu thủ tạm";
/** The HUD of the fight. */
export function hud() {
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
    warning: string,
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
  }
  $("fighter").textContent = FIGHTER;
  // Tạ Hồi Yến (projects/studio-demo/content/practice/ta-hoi-yen.ts) fights as herself: her name in the caption, and the
  // cut playing with what it dealt in the line above it.
  let swordMode = false;
  function roster(activeFighter: PracticeFighter | null) {
    if (swordMode !== !!activeFighter) {
      swordMode = !!activeFighter;
      $("hud").classList.toggle("xuyen-vu", swordMode);
      $("fighter").textContent = activeFighter ? activeFighter.name : FIGHTER;
    }
    const line = activeFighter ? activeFighter.label + (activeFighter.damage ? "  ·  " + activeFighter.damage : "") + (activeFighter.total ? "  ·  Tổng " + activeFighter.total : "") : "";
    const cut = $("cut");
    if (cut.textContent !== line) cut.textContent = line;
  }
  return { draw, roster };
}

/**
 * The HUD's part of the camera's frame, out of view() (src/main.ts): `#hud.defeated` while the target is down.
 * fightView() (projects/studio-demo/studio/arena/camera-rig.ts) calls it once a frame. The letterbox and the HUD's fade under a sequence went
 * with the boss cutscenes on 2026-12-20 (R0).
 */
export function hudChrome(S: { readonly life: number }) {
  return () => {
    $("hud").classList.toggle("defeated", S.life <= 0);
  };
}
