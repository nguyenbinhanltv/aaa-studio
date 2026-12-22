// Studio v3 B3: the fight's HUD and the old panel, built in code (index.html until B3). hudPage() makes them once, at
// start-up and before anything wires them (projects/studio-demo/studio/audio/audio-ui.ts, hud/controls.ts, the fight), and hands them to adopt()
// (projects/studio-demo/runtime/hud/dom.ts) so `$` finds them in or out of the page. They are in the page only where the fight shows:
//   ?qa         from start-up (projects/studio-demo/studio/scene.ts), under the loading screen, as before
//   the Studio  only in the Phòng tập (the practice capability's hud(), which the Studio calls); the old panel leaves
//               the HUD there (hud/controls.ts): the Studio builds its own elements for the controls the project
//               describes (Bloom, Độ nét, Giảm chớp, the volumes, the fight's buttons), and they act on the panel's.
//               During the start-up warm-up only its damage labels (projects/studio-demo/runtime/effects/fx.ts) are in the page, under the loading
//               screen (hudWarming): Chrome compiles the pipelines that draw them there, not in the first fight.
// hud.ts draws the gauges, names the fighter and, for Tạ Hồi Yến, shows her cut in #cut; hud.css is how it all looks.
import { say } from "../../../../../packages/project-api/words";
import { adopt } from "../../../runtime/hud/dom";
import { TACET } from "../../../content/practice/tacet.data";
import "./hud.css";
import { studio } from "../../services";

const MARKUP = `
<section id="panel">
  <button id="test" aria-pressed="false"><kbd>T</kbd>Combat Test<i></i></button
  ><button id="reset"><kbd>X</kbd>Reset Fight</button>
  <div class="chips" id="foxDebug" aria-label="Render">
    <button id="mapQuality" title="Cycle render resolution">Auto</button>
    <button id="mapBloom" aria-pressed="true">Bloom on</button>
  </div>
  <details id="audioMix">
    <summary>Audio Mix</summary>
    <div class="mix-row">
      <label for="volMaster">Master</label>
      <input id="volMaster" type="range" min="0" max="100" value="85" />
      <span id="volMasterVal">85%</span>
    </div>
    <div class="mix-row">
      <label for="volSfx">SFX</label>
      <input id="volSfx" type="range" min="0" max="100" value="92" />
      <span id="volSfxVal">92%</span>
    </div>
    <button id="audioMuteBtn">Mute Audio</button>
    <div id="audioMeta" class="mix-meta">Procedural · 41 slots</div>
  </details>
  <details id="display">
    <summary>Display</summary>
    <label class="mix-row"><input id="reduceFlash" type="checkbox" /> ${say("Reduce flashes", "Giảm chớp")}</label>
  </details>
</section>
<div id="target">
  <small>${say("Level", "Cấp")} 80</small> ${TACET.name}
  <div><i id="life"></i></div>
  <div><i id="vib"></i></div>
  <em></em>
</div>
<div id="lock"></div>
<div id="notice"></div>
<div id="player">
  <div id="cut"></div>
  <div id="hp"><i id="hpFill"></i></div>
  <div class="caption">
    <small>${say("Level", "Cấp")} 90</small> <span id="fighter"></span><span id="health"></span>
  </div>
</div>`;

let root: HTMLElement | null = null;

/** The HUD's root, #hud, made on the first call; `onPage` puts it in the page now (the ?qa page). */
export function hudPage(onPage = false) {
  if (!root) {
    root = document.createElement("div");
    root.id = "hud";
    root.innerHTML = MARKUP;
    adopt(root);
  }
  if (onPage) hudOnPage(true);
  return root;
}

/** Put the HUD in the page, over the canvas and under the Studio's frame, or take it out. */
export function hudOnPage(on: boolean) {
  const el = hudPage();
  if (on === el.isConnected) return;
  // Over the viewport's canvas, which the Studio made and handed over (StudioServices.canvas).
  if (on) studio.canvas.after(el);
  else el.remove();
}

/** The Studio's start-up warm-up (projects/studio-demo/studio/scene.ts): the HUD in the page with nothing of it shown but the damage labels
 *  (`#hud.warming`, hud.css), or out of the page again. A first raster of a kind of layer makes Skia compile a pipeline
 *  (up to 225 ms in tests/team.mjs when the labels first showed in a fight); the pipelines stay compiled after the
 *  layers go, so once under the loading screen is enough. */
export function hudWarming(on: boolean) {
  hudPage().classList.toggle("warming", on);
  hudOnPage(on);
}
