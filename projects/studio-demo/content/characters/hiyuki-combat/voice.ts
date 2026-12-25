import * as T from "three";
import { combatAudio, type AudioVoiceHandle } from "../../../runtime/audio/combatAudioEngine";

// VOICEVOX:九州そら, style 16. Local recordings trimmed to the consonant onset.
const sources = {
  breath: new URL("./breath.wav", import.meta.url),
  parry: new URL("./parry.wav", import.meta.url),
  counter: new URL("./counter.wav", import.meta.url),
  heavy: new URL("./heavy.wav", import.meta.url),
  jump: new URL("./jump.wav", import.meta.url),
  thunder: new URL("./thunder.wav", import.meta.url),
  shadow: new URL("./shadow.wav", import.meta.url),
  fire: new URL("./fire.wav", import.meta.url),
};
type Line = keyof typeof sources;
const cache = new Map<Line, AudioBuffer>();
const loading = new Set<Line>();
async function load(id: Line) {
  if (cache.has(id) || loading.has(id)) return;
  loading.add(id);
  try {
    const response = await fetch(sources[id]);
    if (!response.ok) throw Error(String(response.status));
    cache.set(id, await combatAudio.context().decodeAudioData(await response.arrayBuffer()));
  } catch (e) {
    console.warn("Combat voice unavailable", id, e);
  } finally {
    loading.delete(id);
  }
}

// The face follows the sample clock, so half-speed video does not double
// vowel durations. Release the single mouth channel on cancellation or seek.
export function battleVoice(model: T.Object3D) {
  const head = model.getObjectByName("Head") as T.Mesh;
  const mouth = head?.morphTargetDictionary?.EA_aa;
  const face = head?.morphTargetInfluences;
  let active: { clip: AudioBuffer; key: string; handle?: AudioVoiceHandle; origin: number; offset: number } | undefined;
  let lastValue = -1, original = 0;
  function restore() {
    if (face && mouth !== undefined && face[mouth] === lastValue) face[mouth] = original;
    lastValue = -1;
  }
  function stop() {
    active?.handle?.stop(.012);
    active = undefined;
    restore();
  }
  function pause() {
    if (active?.handle) {
      active.offset = combatAudio.context().currentTime - active.origin;
      active.handle.stop(.009);
      active.handle = undefined;
    }
  }
  function speak(id: Line, late: number) {
    const clip = cache.get(id);
    if (!clip || late >= clip.duration || combatAudio.isMuted || document.hidden) return;
    stop();
    active = { clip, key: "hiyuki-combat-" + id, origin: 0, offset: late };
  }
  function tick() {
    restore();
    if (!active) return false;
    const now = combatAudio.context().currentTime;
    const { clip } = active;
    if (!active.handle) {
      active.origin = now - active.offset;
      active.handle = combatAudio.playDialogue(clip, .51, active.offset, active.key);
    }
    const t = now - active.origin;
    if (t >= clip.duration || combatAudio.isMuted || document.hidden) {
      stop();
      return false;
    }
    if (face && mouth !== undefined) {
      const samples = clip.getChannelData(0);
      const first = Math.max(0, Math.floor((t-.012)*clip.sampleRate));
      const end = Math.min(samples.length, first + Math.floor(.026*clip.sampleRate));
      let power = 0;
      for (let i=first; i<end; i+=4) power += samples[i]*samples[i];
      original = face[mouth];
      lastValue = Math.min(.72, Math.sqrt(power*4/(end-first))*2.15);
      face[mouth] = lastValue;
    }
    return true;
  }
  function remaining() {
    if (!active) return 0;
    const pos = active.handle ? combatAudio.context().currentTime - active.origin : active.offset;
    return Math.max(0, active.clip.duration - pos);
  }
  return { prepare: (...lines: Line[]) => lines.forEach(id => combatAudio.loading(load(id))), speak, tick, stop, pause, remaining };
}
