// Plays the procedural cues and Kohaku on the clip clock: a cue sounds when playback crosses its frame going
// forward. A seek or a jump back (the loop) moves the clock without a sound. The game's mute and volume apply, since
// every voice goes through combatAudio.
import { combatAudio, type AudioVoiceHandle } from "../../audio/combatAudioEngine";
import { render, type Pcm } from "../../audio/dsp";
import { CUES } from "./sfx-cues";

// 「凍れ。」, Kohaku ノーマル. Match tools/voice/aivis/mix-hiyuki.mjs: skip the
// source pre-roll and pan mono to centre at the level used in the approved video.
const FREEZE_FRAME = 128;
const FREEZE_OFFSET = 7563 / 44100;
const FREEZE_GAIN = 0.7071 * 10 ** (-5.1 / 20);

export function katanaSfx() {
  const buffers = new Map<string, AudioBuffer>();
  let started = false;
  let last = -1;
  const active = new Map<AudioVoiceHandle, number>();
  let line: AudioBuffer | undefined;
  let loadingLine = false;
  let speech: { handle: AudioVoiceHandle; origin: number } | undefined;
  let resumeAt: number | undefined;
  let spoken = false;

  async function loadLine() {
    if (line || loadingLine) return;
    loadingLine = true;
    try {
      const response = await fetch(new URL("./kohaku-freeze.wav", import.meta.url));
      if (!response.ok) throw new Error("HTTP " + response.status);
      line = await combatAudio.context().decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      // A missing take must never block the animation or the procedural cues.
      console.warn("HIYUKI: Kohaku dialogue unavailable", error);
    } finally {
      loadingLine = false;
    }
  }

  function pause() {
    if (speech) {
      resumeAt = combatAudio.context().currentTime - speech.origin;
      speech.handle.stop(0.01);
      speech = undefined;
    }
    for (const handle of active.keys()) handle.stop(0.015);
    active.clear();
  }
  function stop() {
    pause();
    resumeAt = undefined;
    spoken = false;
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
  /** Returns the frame for the vowels. A silent seek samples the animation exactly. */
  function update(f: number, playing: boolean) {
    if (!playing || f < last) stop();
    const now = combatAudio.context()?.currentTime ?? 0;
    for (const [handle, end] of active) if (now >= end) active.delete(handle);
    if (speech && line && now - speech.origin >= line.duration) speech = undefined;
    if (playing && last >= 0 && f > last) {
      // Keep the take at natural pitch even in slow motion. Only a real pause
      // preserves the sample position. Seeking past the cue never fires it.
      if (resumeAt !== undefined || (last < FREEZE_FRAME && f >= FREEZE_FRAME)) {
        const offset = resumeAt ?? FREEZE_OFFSET;
        resumeAt = undefined;
        if (line && offset < line.duration && !combatAudio.isMuted) {
          speech = { handle: combatAudio.playDialogue(line, FREEZE_GAIN, offset), origin: now - offset };
          spoken = true;
        }
      }
      for (const c of CUES) {
        if (c.f > last && c.f <= f) {
          const b = buffers.get(c.id);
          // Fourteen closely spaced slashes overlap the impact and its tail.
          if (b) active.set(combatAudio.playBuffer(b, 1, 0.9, 18, "hiyuki-katana"), now + b.duration);
        }
      }
    }
    last = f;
    // At half or quarter speed, the line ends before the body reaches its last
    // vowel. Hold the closed mouth until the clip catches up. Pause keeps its sample.
    if (spoken) {
      const offset = speech ? now - speech.origin : resumeAt;
      if (offset !== undefined) return FREEZE_FRAME + (offset - FREEZE_OFFSET) * 30;
      return Math.max(f, 142);
    }
    return f;
  }
  function prepare() {
    combatAudio.unlock();
    void loadLine();
    preload();
  }
  return { preload, prepare, update, pause, stop, ready: () => buffers.size === CUES.length };
}
