// Studio v2 G6: the top bar's speaker button (#mute), the Audio Mix fold and "Giảm chớp", wired once at start-up,
// before any model loads, on every page (the Studio and the ?qa test page). #mute sits in the top bar outside #hud
// (index.html), so nothing fading the fight's HUD hides it. M and the Studio's audio.mute command press it.
import { say } from "../../../../packages/project-api/words";
import { combatAudio, mute, muted, playSlot, unlock } from "../../runtime/audio/sound";
// Studio v3 B3: the Audio Mix and "Giảm chớp" are built in code (legacy-game-arena/hud/page.ts) and may be out of the
// page here; `$` and byId() find them.
import { $, byId } from "../../runtime/hud/dom";
const DISPLAY_KEY = "vesper_display_v1";

/** The speaker glyph on #mute: crossed out when muted. */
function speaker(off: boolean) {
  $("mute").setAttribute("aria-label", say("Sound off", "Tắt tiếng"));
  $("mute").setAttribute("aria-pressed", String(off));
  $("mute").title = off ? say("Sound on (M)", "Bật tiếng (M)") : say("Sound off (M)", "Tắt tiếng (M)");
  $("mute").innerHTML =
    '<svg viewBox="0 0 48 48"><path d="M6 19H14L24 10V38L14 29H6Z ' +
    (off ? "M31 19L42 30M31 30L42 19" : "M30 17Q37 24 30 31M36 12Q47 24 36 36") +
    '"/></svg>';
}

export interface AudioUi {
  /** "Giảm chớp" (saved per origin in vesper_display_v1): halve the white area and the screen flashes. */
  readonly reduceFlash: boolean;
  /** At most 3 strong flashes a second, whatever asks for them (impact frames, the ultimate's screen fold). */
  allowFlash(now: number): boolean;
}

export function audioUi(): AudioUi {
  speaker(muted);
  $("mute").onclick = () => {
    mute();
    speaker(muted);
  };

  const display = { reduceFlash: false };
  try {
    Object.assign(display, JSON.parse(localStorage.getItem(DISPLAY_KEY) ?? "{}"));
  } catch {}
  const reduceBox = byId("reduceFlash") as HTMLInputElement | null;
  if (reduceBox) {
    reduceBox.checked = display.reduceFlash;
    reduceBox.onchange = () => {
      display.reduceFlash = reduceBox.checked;
      localStorage.setItem(DISPLAY_KEY, JSON.stringify(display));
    };
  }

  // Audio Mix sliders and a dirty-checked status line (the mix is saved by the engine in localStorage).
  const volMaster = $("volMaster") as HTMLInputElement;
  const volSfx = $("volSfx") as HTMLInputElement;
  const volMasterVal = $("volMasterVal");
  const volSfxVal = $("volSfxVal");
  const audioMuteBtn = $("audioMuteBtn");
  const audioMeta = $("audioMeta");
  let lastSummary = "";
  let lastMuted = !muted;
  combatAudio.subscribe((st, info) => {
    const mPct = Math.round(st.master * 100);
    const sPct = Math.round(st.sfx * 100);
    if (volMaster.value !== String(mPct)) volMaster.value = String(mPct);
    if (volSfx.value !== String(sPct)) volSfx.value = String(sPct);
    const mTxt = mPct + "%";
    const sTxt = sPct + "%";
    if (volMasterVal.textContent !== mTxt) volMasterVal.textContent = mTxt;
    if (volSfxVal.textContent !== sTxt) volSfxVal.textContent = sTxt;
    if (lastMuted !== st.muted) {
      lastMuted = st.muted;
      speaker(st.muted);
      audioMuteBtn.textContent = st.muted ? "Unmute Audio" : "Mute Audio";
    }
    const summary = `${info.mode} · ${info.slotCount} slots`;
    if (summary !== lastSummary) {
      lastSummary = summary;
      audioMeta.textContent = summary;
    }
  });
  volMaster.oninput = () => {
    unlock();
    combatAudio.setVolume("master", Number(volMaster.value) / 100);
  };
  volSfx.oninput = () => {
    unlock();
    combatAudio.setVolume("sfx", Number(volSfx.value) / 100);
  };
  audioMuteBtn.onclick = () => {
    mute();
    if (!muted) playSlot("sfx_ui_click_confirm", 1.04, 0.72);
  };

  const flashTimes: number[] = [];
  return {
    get reduceFlash() {
      return display.reduceFlash;
    },
    allowFlash(now) {
      while (flashTimes.length && now - flashTimes[0] > 1) flashTimes.shift();
      if (flashTimes.length >= 3) return false;
      flashTimes.push(now);
      return true;
    },
  };
}
