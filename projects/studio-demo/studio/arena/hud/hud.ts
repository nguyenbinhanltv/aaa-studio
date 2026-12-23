// Studio v2 G8: the fight's HUD in one module, from src/ui.ts (health, Vibration, the target's mark and the lock).
// Studio upgrade U4.6: it reads the fighter on stage as a PracticeFighter (its name, label, damage, and its health out
// of its data's hp) and the construct's gauges out of its data (content/practice/tacet.data.ts). No ability row,
// cooldowns or gauges (Qingxiao's went with her, as src/roster.ts's fighter cards went with the quick swap on
// 2026-12-20, R0). Loading the module touches nothing on the page: hud() returns the two calls the fight's frame makes,
// draw() and roster(). Studio v3 B3: the elements it fills are page.ts's, found through `$`
// (projects/studio-demo/runtime/hud/dom.ts) whether the HUD is in the page or not.
import { say } from "../../../../../packages/project-api/words";
import * as T from "three";
import { $, note } from "../../../runtime/hud/dom";
import type { PracticeFighter } from "../../../../../packages/project-api/practice";
import { h } from "../../../../../packages/project-api/elements";
import { viewSize } from "../../../../../packages/core/view-size";
import { TACET } from "../../../content/practice/tacet.data";
import { STAND_IN } from "../../../content/practice/stand-in.data";
import "./hud.css";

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
  let oldHP = -1,
    /** The fighter's full health, from its data (roster() sets it). */
    full = STAND_IN.hp;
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
    bar(0, life / TACET.life, dt);
    bar(1, vib / TACET.stagger, dt);
    bar(2, hp / full, dt);
    if (oldHP !== hp) {
      oldHP = hp;
      $("health").textContent = [hp, full].map((n) => n.toLocaleString(document.documentElement.lang)).join(" / ");
    }
  }
  $("fighter").textContent = STAND_IN.name;
  // The fighter on stage by name, and the cut playing with what it dealt in the line above its health. A picked fighter
  // (Tạ Hồi Yến) shows its bars on the bare stage too (`xuyen-vu`, hud.css); the stand-in has nothing to say there.
  let shownFighter: PracticeFighter | null = null;
  function roster(fighter: PracticeFighter, standIn: PracticeFighter) {
    if (shownFighter !== fighter) {
      shownFighter = fighter;
      full = fighter.data.hp;
      oldHP = -1;
      $("hud").classList.toggle("xuyen-vu", fighter !== standIn);
      $("fighter").textContent = fighter.name;
    }
    const line = fighter.label + (fighter.damage ? "  ·  " + fighter.damage : "") + (fighter.total ? say(`  ·  Total ${fighter.total}`, `  ·  Tổng ${fighter.total}`) : "");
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
