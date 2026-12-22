import type * as T from "three";
import { combatAudio, type AudioVoiceHandle } from "../../../runtime/audio/combatAudioEngine";
import type { katanaSfx } from "../hiyuki-katana/sfx";
import { battleVoice } from "./voice";
import type { Step } from "./score";
import type { Edge } from "../../effects/hiyuki-combat/contact.mjs";

const takes = [
  { pitch: 1, gain: 1, brightness: 0 },
  { pitch: 1.043, gain: .96, brightness: 1.65 },
  { pitch: .965, gain: 1.02, brightness: -1.25 },
];

function sweep(step: Step, trace: Edge[], angle: number) {
  if (!step.trail) return 0;
  const [a,b] = step.trail, p = trace[a].tip, q = trace[b].tip;
  const x = (q[0]-p[0])*Math.cos(angle) - (q[2]-p[2])*Math.sin(angle);
  return Math.max(-.48, Math.min(.48, x*.36));
}

export function combatSound(model: T.Object3D, steel: ReturnType<typeof katanaSfx>, traces: Record<string, Edge[]>) {
  const voice = battleVoice(model);
  const playing = new Map<AudioVoiceHandle, number>();
  const next = new Map<string, number>();
  let selections = new WeakMap<Step, typeof takes[number]>();
  function variant(step: Step) {
    const cached = selections.get(step);
    if (cached) return cached;
    const i = next.get(step.id) ?? 0;
    next.set(step.id, (i+1) % takes.length);
    selections.set(step,takes[i]);
    return takes[i];
  }
  function prepare() {
    steel.prepare();
    voice.prepare("breath", "heavy", "jump", "parry", "counter");
  }
  function pause() {
    for (const handle of playing.keys()) handle.stop(.012);
    playing.clear();
    voice.pause();
  }
  function stop() { pause(); voice.stop(); selections = new WeakMap(); }
  // Only real playback calls this. Frame intervals never overlap. A direct
  // seek, a held frame and a panel refresh cannot trigger contact sounds.
  function advance(parts: Step[], from: number, to: number, rate: number, angle: number) {
    if (document.hidden || combatAudio.isMuted) return stop();
    const now = combatAudio.context().currentTime;
    for (const [handle, end] of playing) if (end <= now) playing.delete(handle);
    for (let i=0; i<parts.length; i++) {
      const { id, start, end, hit, event } = parts[i];
      if (start > to || start+end <= from) continue;
      const crosses = (f: number) => f < end && start+f > from && start+f <= to;
      const late = (f: number) => Math.max(0, (to-start-f)/(60*rate));
      const take = variant(parts[i]);
      function stroke(wind = false) {
        const pan = sweep(parts[i], traces[id], angle);
        return { from: wind ? -pan : pan*.42, to: pan, sweep: (wind ? .2/rate : .086),
          speech: voice.remaining(), brightness: take.brightness };
      }
      function play(key: string, speed: number, gain: number, wind = false) {
        const clip = steel.sample(key);
        if (!clip) return;
        const pitch = speed * take.pitch;
        playing.set(combatAudio.playBuffer(clip, pitch, gain*take.gain, 8, "hiyuki-combat", 0, stroke(wind), steel.cueOf(key)),
          now + clip.duration/pitch);
      }
      if (id === "IN" && crosses(16)) play("draw", .82, .83);
      if (id === "OUT" && crosses(68)) play("sliver", .76, .54);
      if (id === "J1" && crosses(2)) voice.speak("jump",late(2));
      if (id === "H1" && crosses(10)) voice.speak("heavy",late(10));
      if (id === "C1" && parts[i-1]?.id !== "D1" && crosses(2)) voice.speak("counter",late(2));
      if (id === "A1" && crosses(4) && parts[i+2]?.id !== "H1") voice.speak("breath",late(4));
      if (hit !== null) {
        const heavy = id === "H1" || id === "J1" || id === "A3";
        const reverse = id === "A2" || id === "C1" || id === "J2";
        const pitch = heavy ? .83 : reverse ? 1.09 : 1;
        // Wind apex is 128 ms into cut1 and 97 ms into cut2.
        if (crosses(hit-(reverse ? 5.82 : 7.68)/(pitch*take.pitch)))
          play(reverse ? "cut2-air" : "cut1-air", pitch*rate, heavy ? .96 : .79, true);
      }
      if (!event || !crosses(event.at)) continue;
      if (event.kind === "parry") {
        voice.speak("parry", late(event.at));
        playing.set(combatAudio.play("sfx_parry_clang", 1.09*take.pitch, .68*take.gain, {stroke:stroke()}), now + 2);
      } else if (event.kind === "block") {
        play("cut2", .88, .77);
      } else {
        const heavy = ["A3","H1","J1","S2"].includes(id);
        play(heavy ? "iai-draw" : "cut1", heavy ? .87 : 1.04, .76);
        if (heavy) play("spin-burst", .92, .49);
      }
    }
    voice.tick();
  }
  return { prepare, stop, pause, advance };
}
