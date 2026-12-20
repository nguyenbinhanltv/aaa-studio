// Studio v3 B3: the fight's HUD and the old panel, built in code (index.html until B3). hudPage() makes them once, at
// start-up and before anything wires them (src/core/audio-ui.ts, src/render.ts, the fight), and hands them to adopt()
// (src/core/dom.ts) so `$` finds them in or out of the page. They are in the page only where the fight shows:
//   ?qa         from start-up (src/boot.ts), under the loading screen, as before
//   the Studio  only in the Phòng tập (src/studio/studio.ts calls hudOnPage); the Studio takes the controls it uses out
//               of #panel first (Bloom, Độ nét, Giảm chớp, the Audio Mix, the fight's buttons) and drops the rest.
//               During the start-up warm-up only its damage labels (src/fx.ts) are in the page, under the loading
//               screen (hudWarming): Chrome compiles the pipelines that draw them there, not in the first fight.
// hud.ts fills #abilities and draws the gauges; hud.css is how it all looks.
import { adopt } from "../../../../core/dom";
import "./hud.css";

const MARKUP = `
<section id="panel">
  <button id="test"><kbd>T</kbd>Combat Test<i></i></button
  ><button id="reset"><kbd>X</kbd>Reset Fight</button>
  <button id="theme"><kbd>C</kbd><span>Havoc</span><b>◇</b></button>
  <div class="chips" id="bossPick" aria-label="Boss">
    <button data-boss="tacet" class="on">Boss: Tacet Construct</button
    ><button data-boss="fox">Fox Incarnate</button>
  </div>
  <div class="chips" id="foxDebug" aria-label="Render">
    <button id="mapQuality" title="Cycle render resolution">Auto</button>
    <button id="mapBloom" aria-pressed="true">Bloom on</button>
  </div>
  <details id="qingKit">
    <summary>Qingxiao Kit</summary>
    <button id="fillForte">Fill Qin Heart + Sword Cadence (100/100)</button>
    <button id="fly">Enter Sword Flight</button>
    <button id="fillEnergy">Fill Liberation Energy</button>
  </details>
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
    <label class="mix-row"><input id="reduceFlash" type="checkbox" /> Giảm chớp (reduce flashes)</label>
  </details>
</section>
<div id="target">
  <small>Lv. 80</small> Tacet Construct
  <div><i id="life"></i></div>
  <div><i id="vib"></i></div>
  <em></em>
</div>
<div id="lock"></div>
<div id="notice"></div>
<div id="player">
  <div id="teamAura"></div>
  <div id="hearts">
  <div id="flight"></div>
  <div id="stance"></div>
  <div class="heart-label"><span id="qin"></span><span id="cadence"></span></div>
  <div id="twin"><i></i><i></i></div>
  <div id="power"></div>
  </div>
  <div id="hp"><i id="hpFill"></i></div>
  <div class="caption">
    <small>Lv. 90</small> &nbsp; <span id="fighter"></span><span id="health"></span>
  </div>
</div>
<div id="abilities"></div>`;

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
  if (on) document.getElementById("field")!.after(el);
  else el.remove();
}

/** The Studio's start-up warm-up (src/boot.ts): the HUD in the page with nothing of it shown but the damage labels
 *  (`#hud.warming`, hud.css), or out of the page again. A first raster of a kind of layer makes Skia compile a pipeline
 *  (up to 225 ms in tests/team.mjs when the labels first showed in a fight); the pipelines stay compiled after the
 *  layers go, so once under the loading screen is enough. */
export function hudWarming(on: boolean) {
  hudPage().classList.toggle("warming", on);
  hudOnPage(on);
}
