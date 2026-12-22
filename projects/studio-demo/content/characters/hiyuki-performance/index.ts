import * as T from "three";
import { combatAudio, type AudioVoiceHandle } from "../../../runtime/audio/combatAudioEngine";
import { seat } from "../../effects/hiyuki-iai/seat.mjs";
import { named } from "../hiyuki-words";

type Cue = { start: number; duration: number; gain: number };
type Entry = {
  clip: Parameters<typeof T.AnimationClip.parse>[0];
  loop: boolean;
  label: string;
  group: string;
  weights: Record<string, number[]>;
  travel?: number[];
  cue?: Cue;
};

// All dialogue was recorded offline with VOICEVOX:九州そら, style 16.
const sounds = import.meta.glob("./*.wav", { eager: true, query: "?url", import: "default" }) as Record<string, string>;

async function readEntries(url: URL): Promise<Entry[]> {
  const response = await fetch(url);
  if (!response.ok) throw Error("HIYUKI motion " + response.status);
  const bytes = await response.arrayBuffer();
  const stream = new Blob([bytes]).stream();
  return new Response(new Uint8Array(bytes)[0] === 31
    ? stream.pipeThrough(new DecompressionStream("gzip")) : stream).json()
    .then((list: Entry[]) => list.map(e => ({ ...e, label: named(e.label), group: named(e.group) })));
}

export async function performances() {
  const [acting, gait] = await Promise.all([
    readEntries(new URL("./acting.json.gz", import.meta.url)),
    readEntries(new URL("./gait.json.gz", import.meta.url)).catch(error => {
      console.warn("HIYUKI: using original walk", error);
      return [];
    }),
  ]);
  const takes = new Map(acting.map(({ clip, ...entry }) => {
    const action = T.AnimationClip.parse({ ...clip, uuid: T.MathUtils.generateUUID() });
    return [action.name, { ...entry, clip: action }] as const;
  }));
  // The approved walk changes only hips.position. Keep all other tracks from Walk C.
  const walk = takes.get("walk")!;
  if (!gait.length) takes.set("walk", { ...walk, travel: [0, 6 * 2.48675] });
  for (const { clip, ...entry } of gait) {
    const action = T.AnimationClip.parse({ ...clip, uuid: T.MathUtils.generateUUID() });
    if (action.name === "walk") {
      const hips = action.tracks[0];
      action.tracks = walk.clip.tracks.map(track => track.name === hips.name ? hips : track);
    }
    takes.set(action.name, { ...entry, clip: action });
  }
  return takes;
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
        speech = combatAudio.playDialogue(buffer, .72 * cue.gain, offset, "hiyuki-performance-" + current);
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
