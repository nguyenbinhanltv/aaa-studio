// Plays the procedural cues of sfx-cues.ts on the clip clock: a cue sounds when playback crosses its frame going
// forward. A seek or a jump back (the loop) moves the clock without a sound. The game's mute and volume apply, since
// every voice goes through combatAudio.
import { combatAudio } from "../../audio/combatAudioEngine";
import { render } from "../../audio/dsp";
import { CUES } from "./sfx-cues";

export function katanaSfx() {
  const buffers = new Map<string, AudioBuffer>();
  let started = false;
  let last = -1;
  /** Renders the cues a few at a time, so the page stays responsive while it works. */
  function prepare() {
    // The Studio leaves the game's audio asleep until a key is pressed in a fight; choosing this clip wakes it (the
    // click that chose it lets the context resume). The game's mute and volume still apply to every voice.
    combatAudio.unlock();
    if (started) return;
    started = true;
    const ctx = combatAudio.context();
    if (!ctx) return void (started = false);
    let k = 0;
    const next = () => {
      const end = Math.min(CUES.length, k + 3);
      for (; k < end; k++) {
        const c = CUES[k];
        const pcm = render(c.sec, c.make, c.o);
        const b = ctx.createBuffer(2, pcm.l.length, pcm.sr);
        b.copyToChannel(pcm.l as Float32Array<ArrayBuffer>, 0);
        b.copyToChannel(pcm.r as Float32Array<ArrayBuffer>, 1);
        buffers.set(c.id, b);
      }
      if (k < CUES.length) setTimeout(next, 0);
    };
    setTimeout(next, 0);
  }
  /** f: clip frame now; playing: the clip advanced by itself since the last call (not a seek). */
  function update(f: number, playing: boolean) {
    if (playing && last >= 0 && f > last && f - last < 4) {
      for (const c of CUES) {
        if (c.f > last && c.f <= f) {
          const b = buffers.get(c.id);
          if (b) combatAudio.playBuffer(b, 1, 0.9, 8, "hiyuki-katana");
        }
      }
    }
    last = f;
  }
  return { prepare, update, ready: () => buffers.size === CUES.length };
}
