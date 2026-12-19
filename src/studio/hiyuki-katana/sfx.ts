// Plays the procedural cues of sfx-cues.ts on the clip clock: a cue sounds when playback crosses its frame going
// forward. A seek or a jump back (the loop) moves the clock without a sound. The game's mute and volume apply, since
// every voice goes through combatAudio.
import { combatAudio, type AudioVoiceHandle } from "../../audio/combatAudioEngine";
import { render, type Pcm } from "../../audio/dsp";
import { CUES } from "./sfx-cues";

export function katanaSfx() {
  const buffers = new Map<string, AudioBuffer>();
  let started = false;
  let last = -1;
  const active = new Map<AudioVoiceHandle, number>();
  function stop() {
    for (const handle of active.keys()) handle.stop(0.015);
    active.clear();
    last = -1;
  }
  /** Stream PCM in cue order. Keep playback independent of worker availability. */
  function preload() {
    if (started) return;
    started = true;
    function cache(id: string, pcm: Pcm) {
      const b = new AudioBuffer({ numberOfChannels: 2, length: pcm.l.length, sampleRate: pcm.sr });
      b.copyToChannel(pcm.l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(pcm.r as Float32Array<ArrayBuffer>, 1);
      buffers.set(id, b);
    }
    let k = 0;
    const fallback = () => {
      const c = CUES[k++];
      if (!buffers.has(c.id)) cache(c.id, render(c.sec, c.make, c.o));
      if (k < CUES.length) setTimeout(fallback, 0);
    };
    try {
      const worker = new Worker(new URL("./sfx.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }: MessageEvent<{ id: string; pcm: Pcm }>) => {
        cache(data.id, data.pcm);
        if (buffers.size === CUES.length) worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        fallback();
      };
    } catch {
      fallback();
    }
  }
  /** f: clip frame now; playing: the clip advanced by itself since the last call (not a seek). */
  function update(f: number, playing: boolean) {
    if (!playing || f < last) stop();
    const now = combatAudio.context()?.currentTime ?? 0;
    for (const [handle, end] of active) if (now >= end) active.delete(handle);
    if (playing && last >= 0 && f > last) {
      for (const c of CUES) {
        if (c.f > last && c.f <= f) {
          const b = buffers.get(c.id);
          // Fourteen closely spaced slashes overlap the impact and its tail.
          if (b) active.set(combatAudio.playBuffer(b, 1, 0.9, 18, "hiyuki-katana"), now + b.duration);
        }
      }
    }
    last = f;
  }
  function prepare() {
    combatAudio.unlock();
    preload();
  }
  return { preload, prepare, update, stop, ready: () => buffers.size === CUES.length };
}
