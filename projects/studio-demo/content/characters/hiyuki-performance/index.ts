import * as T from "three";
import { combatAudio, type AudioVoiceHandle } from "../../../../../packages/audio/combatAudioEngine";
import { seat } from "../../effects/hiyuki-iai/seat.mjs";

type Cue = { start: number; duration: number; gain: number };
type Entry = {
  clip: Parameters<typeof T.AnimationClip.parse>[0];
  loop: boolean;
  label: string;
  group: string;
  weights: Record<string, number[]>;
  cue?: Cue;
};

// All dialogue was recorded offline with VOICEVOX:九州そら, style 16.
const sounds = import.meta.glob("./*.wav", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

export async function performances() {
  const response = await fetch(new URL("./acting.json.gz", import.meta.url));
  if (!response.ok) throw Error("HIYUKI motion " + response.status);
  const bytes = await response.arrayBuffer();
  const stream = new Blob([bytes]).stream();
  const json: Entry[] = await new Response(new Uint8Array(bytes)[0] === 31
    ? stream.pipeThrough(new DecompressionStream("gzip")) : stream).json();
  return new Map(json.map(({ clip, ...entry }) => {
    const action = T.AnimationClip.parse({ ...clip, uuid: T.MathUtils.generateUUID() });
    return [action.name, { ...entry, clip: action }] as const;
  }));
}

// Start fetching in parallel with the GLB. A missing take never cancels the other clips.
export async function recordings() {
  const buffers = new Map<string, AudioBuffer>();
  await Promise.all(Object.entries(sounds).map(async ([file, url]) => {
    const name = file.slice(2, -4);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw Error(String(response.status));
      buffers.set(name, await combatAudio.context().decodeAudioData(await response.arrayBuffer()));
    } catch (error) {
      console.warn("HIYUKI dialogue unavailable", name, error);
    }
  }));
  return buffers;
}

export function actingLayer(rig: T.Object3D, body: T.Group, motions: Awaited<ReturnType<typeof performances>>, buffers: Map<string, AudioBuffer>) {
  const props = new T.Group();
  props.name = "wave_seat";
  seat(props);
  props.visible = false;
  body.add(props);
  const meshes: T.Mesh[] = [];
  rig.traverse((o) => {
    if ((o as T.Mesh).morphTargetDictionary) meshes.push(o as T.Mesh);
  });

  let current = "";
  let last = 0;
  let origin = 0;
  let resume: number | undefined;
  let finished = false;
  let speech: AudioVoiceHandle | undefined;
  let channels: { dst: number[]; index: number; samples: number[]; mouth: boolean }[] = [];
  function stopVoice() {
    speech?.stop(.01);
    speech = undefined;
    resume = undefined;
  }
  function sample(t: number, mouth = t) {
    for (const { dst, index, samples, mouth: vowel } of channels) {
      const f = Math.min(samples.length - 1, Math.max(0, (vowel ? mouth : t) * 60));
      const k = Math.floor(f);
      dst[index] = T.MathUtils.lerp(samples[k], samples[k + 1] ?? samples[k], f - k);
    }
  }
  function seek(t: number) {
    stopVoice();
    last = t;
    finished = false;
    sample(t);
  }
  function select(name: string) {
    for (const { dst, index } of channels) dst[index] = 0;
    channels = [];
    current = name;
    const data = motions.get(name);
    props.visible = !!data && name === "wave_goodbye_01";
    if (data?.cue) combatAudio.unlock();
    if (data) for (const [key, samples] of Object.entries(data.weights)) {
      for (const m of meshes) {
        const index = m.morphTargetDictionary?.["EA_" + key];
        if (index !== undefined && m.morphTargetInfluences) channels.push({
          dst: m.morphTargetInfluences, index, samples, mouth: /_mouth$|^(aa|ih|ou|ee|oh)$/.test(key),
        });
      }
    }
    seek(0);
  }
  function tick(t: number, running: boolean) {
    const cue = motions.get(current)?.cue;
    if (!cue || t < last) return seek(t);
    const now = combatAudio.context().currentTime;
    const buffer = buffers.get(current);
    if (speech && (now - origin >= cue.duration || combatAudio.isMuted)) {
      stopVoice();
      finished = true;
    }
    if (!running && speech) {
      speech.stop(.01);
      speech = undefined;
      resume = now - origin;
    }
    if (running && (resume !== undefined || (last < cue.start && t >= cue.start))) {
      const offset = resume ?? t - cue.start;
      resume = undefined;
      if (buffer && offset < buffer.duration && !combatAudio.isMuted) {
        speech = combatAudio.playDialogue(buffer, .72 * cue.gain, offset);
        origin = now - offset;
      }
    }
    last = t;
    // The body follows the timeline. At slow rates the mouth follows the unpitched voice.
    const elapsed = speech ? now - origin : resume;
    sample(t, elapsed !== undefined ? cue.start + elapsed : finished ? Math.max(t, cue.start + cue.duration) : t);
  }
  return { select, tick, seek };
}
