import type * as T from "three";
import { combatAudio, type AudioVoiceHandle } from "../../audio/combatAudioEngine";
import type { katanaSfx } from "../hiyuki-katana/sfx";
import { battleVoice } from "./voice";
import type { Step } from "./score";

export function combatSound(model: T.Object3D, steel: ReturnType<typeof katanaSfx>) {
  const voice = battleVoice(model);
  const playing = new Map<AudioVoiceHandle, number>();
  function prepare() {
    steel.prepare();
    voice.prepare("breath", "heavy", "jump", "parry", "counter");
  }
  function pause() {
    for (const handle of playing.keys()) handle.stop(.012);
    playing.clear();
    voice.pause();
  }
  function stop() { pause(); voice.stop(); }
  function play(id: string, rate: number, gain: number) {
    const clip = steel.sample(id);
    if (clip) playing.set(combatAudio.playBuffer(clip, rate, gain, 8, "hiyuki-combat"),
      combatAudio.context().currentTime + clip.duration/rate);
  }
  // Only real playback calls this. Frame intervals never overlap. A direct
  // seek, a held frame and a panel refresh cannot trigger contact sounds.
  function advance(parts: Step[], from: number, to: number, rate: number) {
    if (document.hidden || combatAudio.isMuted) return stop();
    const now = combatAudio.context().currentTime;
    for (const [handle, end] of playing) if (end <= now) playing.delete(handle);
    for (let i=0; i<parts.length; i++) {
      const { id, start, end, hit, event } = parts[i];
      if (start > to || start+end <= from) continue;
      const crosses = (f: number) => f < end && start+f > from && start+f <= to;
      const late = (f: number) => Math.max(0, (to-start-f)/(60*rate));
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
        if (crosses(hit-(reverse ? 5.82 : 7.68)/pitch))
          play(reverse ? "cut2-air" : "cut1-air", pitch*rate, heavy ? .96 : .79);
      }
      if (!event || !crosses(event.at)) continue;
      if (event.kind === "parry") {
        playing.set(combatAudio.play("sfx_parry_clang", 1.09, .68), now + 2);
        voice.speak("parry", late(event.at));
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
