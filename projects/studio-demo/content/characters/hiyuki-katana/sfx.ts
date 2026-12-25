// Schedule a short window of clip time. Pause, seek and speed changes invalidate pending starts.
import { combatAudio, type AudioVoiceHandle } from "../../../runtime/audio/combatAudioEngine";
import { render, type Pcm } from "../../../../../packages/audio/dsp";
import { loadBank, mixFoley, type Bank } from "../../../runtime/audio/recordings";
import { CUE_GAIN, CUES } from "./sfx-cues";

// 「凍れ。」 VOICEVOX:九州そら, ノーマル 16. Skip the pre-roll from pipelines/voice/voicevox/sora.py.
const FREEZE_FRAME = 128;
const FREEZE_OFFSET = 2344 / 24000;
const FREEZE_GAIN = 0.7071 * 10 ** (-5.1 / 20);

/** An optional local mix that replaces cues (the Studio's Iai audition, studio/hiyuki/audition.ts). */
export type Audition = {
  load(): Promise<void>;
  buffer(id: string, openingDraw?: boolean): AudioBuffer | undefined;
};

export function katanaSfx(load: () => Promise<Bank> = loadBank, audition?: Audition) {
  const buffers = new Map<string, AudioBuffer>();
  let rendered: Promise<void> | undefined;
  let last = -1;
  const active = new Map<string, { handle: AudioVoiceHandle; start: number; end: number; stretch: boolean }>();
  let lastRate = 1;
  let line: AudioBuffer | undefined;
  let loadingLine: Promise<void> | undefined;
  let speech: { handle: AudioVoiceHandle; origin: number } | undefined;
  let resumeAt: number | undefined;
  let spoken = false;

  const loadLine = () => (loadingLine ??= fetchLine());
  async function fetchLine() {
    try {
      const response = await fetch(new URL("./sora-freeze.wav", import.meta.url));
      if (!response.ok) throw new Error("HTTP " + response.status);
      line = await combatAudio.context().decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      // A missing take must never block the animation or the procedural cues.
      console.warn("HIYUKI: Sora dialogue unavailable", error);
      loadingLine = undefined;
    }
  }

  function pause() {
    if (speech) {
      resumeAt = combatAudio.context().currentTime - speech.origin;
      speech.handle.stop(0.01);
      speech = undefined;
    }
    for (const { handle } of active.values()) handle.stop(0.015);
    active.clear();
  }
  function stop() {
    pause();
    resumeAt = undefined;
    spoken = false;
    last = -1;
  }
  /** Stream PCM in cue order. Keep playback independent of worker availability. */
  const preload = () => (rendered ??= new Promise((all) => void stream(all)));
  async function stream(all: () => void) {
    const bank = await load();
    function cache(id: string, pcm: Pcm) {
      const b = new AudioBuffer({ numberOfChannels: 2, length: pcm.l.length, sampleRate: pcm.sr });
      b.copyToChannel(pcm.l as Float32Array<ArrayBuffer>, 0);
      b.copyToChannel(pcm.r as Float32Array<ArrayBuffer>, 1);
      buffers.set(id, b);
      if (buffers.size === CUES.length) all();
    }
    let k = 0;
    const fallback = () => {
      const c = CUES[k++];
      if (!buffers.has(c.id)) cache(c.id, mixFoley(render(c.sec, c.make, c.o), bank, c.id));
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
      worker.postMessage(bank);
    } catch {
      fallback();
    }
  }
  /** Returns the frame for the vowels. A silent seek samples the animation exactly. */
  function update(f: number, playing: boolean, rate = 1) {
    if (!playing || f < last) stop();
    const now = combatAudio.context()?.currentTime ?? 0;
    for (const [id, voice] of active) {
      if (now >= voice.end) active.delete(id);
      else if ((lastRate !== rate && (voice.start > now || voice.stretch)) || combatAudio.isMuted) {
        voice.handle.stop(.012);
        active.delete(id);
      }
    }
    lastRate = rate;
    if (speech && line && now - speech.origin >= line.duration) speech = undefined;
    if (playing && last >= 0 && f > last) {
      // Keep the take at natural pitch even in slow motion. Only a real pause
      // preserves the sample position. Seeking past the cue never fires it.
      if (resumeAt !== undefined || (last < FREEZE_FRAME && f >= FREEZE_FRAME)) {
        const offset = resumeAt ?? FREEZE_OFFSET;
        resumeAt = undefined;
        if (line && offset < line.duration && !combatAudio.isMuted) {
          speech = { handle: combatAudio.playDialogue(line, FREEZE_GAIN, offset, "hiyuki-katana-sora-freeze"), origin: now - offset };
          spoken = true;
        }
      }
      if (rate > 0 && !combatAudio.isMuted) {
        for (const c of CUES) {
          if (c.f <= last || active.has(c.id)) continue;
          const lead = (c.f - f) / (30 * rate);
          if (lead > .045 || lead < -.075) continue;
          const b = audition?.buffer(c.id) ?? buffers.get(c.id);
          if (!b) continue;
          const start = now + Math.max(0, lead);
          const playback = c.followSpeed ? rate : 1;
          const handle = combatAudio.playBuffer(b, playback, CUE_GAIN, 18, "hiyuki-katana", start, undefined, c.id);
          active.set(c.id, { handle, start, end: start + b.duration / playback, stretch: !!c.followSpeed });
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
    combatAudio.loading(Promise.all([audition?.load(), loadLine(), preload()]));
  }
  // Combat swings use the single katana sample. Reserve the longer Samurai
  // draw for unsheathing, even in the default local audition.
  /** The cue a sample is (its key in the project's levels). */
  const cueOf = (id: string) => (id === "draw" ? "iai-draw-air" : id);
  const sample = (id: string) => id === "draw"
    ? audition?.buffer("cut1-air") ?? buffers.get(cueOf(id))
    : audition?.buffer(id, false) ?? buffers.get(id);
  return { preload, prepare, update, pause, stop, sample, cueOf, ready: () => buffers.size === CUES.length };
}
