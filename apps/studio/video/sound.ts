// The sound of a film (docs/planning/studio-next.md, VD3). The clips play once at their own speed, as on the stage, and the
// project's mix is taken before the speakers, which stay silent. Every frame drawn says which second of the clip goes with
// which one of the mixer's clock: so a sound lies in the film where the clip has it, however late the picture was.
import type * as T from "three";
import type { Listening } from "../../../packages/project-api/audio";
import { SaidError, t } from "../lang";
import type { Timeline } from "../mount/parts";
import { renderHooks } from "../renderhooks";
import { fpsOf } from "../timeline";
import type { Task } from "../ui/tasks";
import { RATE, SOUND, SOUND_RATE } from "./codec";
import type { Heard } from "./mp4";
import { framesOf, lengthOf, type Reel, type Take } from "./takes";
import tapUrl from "./tap.worklet?worker&url";

/** A take plays from so long before its first frame, for what still sounds there (seconds). */
const RUN_IN = 0.5;
/** Where two clips meet: the end of one and the start of the next do not click (seconds). */
const FADE = 0.004;
/** Below this there is no sound (-70 dB). */
const SILENCE = 3e-4;
/** The clip was heard to its end when its last frame drawn lies within this of it (seconds). */
const SHORT = 0.1;
/** The clip kept its speed when its first and its last seconds lie within this on the mixer's clock (seconds): one and a half
 *  frames of the film. */
const DRIFT = 0.025;

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1];
const tapped = new WeakSet<BaseAudioContext>();

export interface Stage {
  scene: T.Scene;
  tl: Pick<Timeline, "at">;
  /** The clip plays from this second. */
  begin(clip: Take["clip"], second: number): Promise<void>;
}

/** What each take sounds like; null when the task was stopped. */
export async function hear({ scene, tl, begin }: Stage, listening: Listening, takes: Take[], { signal, step }: Task): Promise<AudioBuffer[] | null> {
  const { mix } = listening,
    context = mix.context as AudioContext,
    rate = context.sampleRate;
  if (!tapped.has(context)) await context.audioWorklet.addModule(tapUrl);
  tapped.add(context);
  const tap = new AudioWorkletNode(context, "film-tap", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: "explicit" });
  let blocks: [at: number, left: Float32Array, right: Float32Array][] = [];
  tap.port.onmessage = (e) => blocks.push(e.data);
  mix.connect(tap);

  /** Plays the take; each frame's second of the clip and of the mixer's clock. */
  const play = (take: Take, from: number, end: number) =>
    new Promise<[clip: number, mixer: number][]>((done, fail) => {
      const clock: [number, number][] = [],
        first = take.from / fpsOf(take.clip),
        late = context.currentTime + (end - from) * 2 + 5;
      let told = 0;
      const stop = (why?: Error) => {
        off();
        document.removeEventListener("visibilitychange", covered);
        why ? fail(why) : done(clock);
      };
      const covered = () => document.hidden && stop(new SaidError(t("The page was covered while the sound was taken, so the film was not made. Keep it in front.")));
      const off = renderHooks(scene).after("film.hear", () => {
        const { name, t: at = 0 } = tl.at();
        if (signal.aborted) return stop();
        if (context.currentTime > late) return stop(slow());
        // A move may be named only while it plays: not yet, or it is at its end.
        if (!name) return clock.length ? stop() : undefined;
        if (name !== take.clip.name) return stop(new SaidError(t("Another clip came on the stage, so the film was not made.")));
        // The clip begins again, or stands at its end.
        if (clock.length && at < clock[clock.length - 1][0] - 0.02) return stop();
        clock.push([at, context.currentTime]);
        const passed = Math.max(0, Math.min(lengthOf(take), Math.round((at - first) * RATE)));
        if (passed > told) step(passed - told), (told = passed);
        if (at >= end) stop();
      });
      document.addEventListener("visibilitychange", covered);
      if (document.hidden) covered();
    });

  try {
    const out: AudioBuffer[] = [];
    for (const take of takes) {
      const { clip } = take,
        first = take.from / fpsOf(clip),
        from = first - Math.min(RUN_IN, first),
        n = Math.round((lengthOf(take) / RATE) * rate);
      await begin(clip, from);
      await listening.ready();
      for (let turn = 1; ; turn++) {
        if (signal.aborted) return null;
        blocks = [];
        await begin(clip, from);
        const end = Math.min(first + lengthOf(take) / RATE, clip.dur - 1e-3),
          clock = await play(take, from, end);
        if (signal.aborted) return null;
        const offs = clock.map(([a, b]) => b - a),
          third = Math.ceil(offs.length / 3);
        if (!offs.length || clock[clock.length - 1][0] < end - SHORT || Math.abs(median(offs.slice(-third)) - median(offs.slice(0, third))) > DRIFT) {
          if (turn < 3) continue;
          throw slow();
        }
        const start = Math.round((first + median(offs)) * rate);
        while (!signal.aborted && context.currentTime * rate < start + n) await new Promise(requestAnimationFrame);
        // The last blocks are on their way from the mixer.
        await new Promise((there) => setTimeout(there, 50));
        const heard = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: rate });
        for (const [at, ...sides] of blocks)
          sides.forEach((side, i) => {
            const skip = Math.max(0, start - at),
              to = at + skip - start;
            if (skip < side.length && to < n) heard.getChannelData(i).set(side.subarray(skip, Math.min(side.length, skip + n - to)), to);
          });
        out.push(heard);
        break;
      }
    }
    return out;
  } finally {
    mix.disconnect(tap);
    tap.port.onmessage = null;
    tap.port.close();
  }
}
const slow = () => new SaidError(t("The clip did not keep its speed on this computer, so its sound would not fit the picture. Close other programs and try again, or record without sound."));

/** The samples this browser's encoder puts before what it is given: 2112 where the system's own encodes (macOS), and the
 *  number changes with the browser's version. No part of WebCodecs says it, so a short noise goes through once. */
let lead: Promise<number> | undefined;
const leadOf = () =>
  (lead ??= (async () => {
    const at = 2048,
      long = 8192,
      noise = Float32Array.from({ length: 512 }, (_, i) => Math.sin(i * i * 0.004) / 2),
      side = new Float32Array(long);
    side.set(noise, at);
    const coded: EncodedAudioChunk[] = [],
      heard: number[] = [];
    let config: AudioDecoderConfig | undefined, fault: unknown;
    const error = (e: unknown) => (fault = e),
      encoder = new AudioEncoder({ output: (chunk, about) => (coded.push(chunk), (config ??= about?.decoderConfig)), error }),
      decoder = new AudioDecoder({
        output(data) {
          const part = new Float32Array(data.numberOfFrames);
          data.copyTo(part, { planeIndex: 0, format: "f32-planar" });
          data.close();
          for (const v of part) heard.push(v);
        },
        error,
      });
    encoder.configure(SOUND);
    const given = new AudioData({ format: "f32-planar", sampleRate: SOUND_RATE, numberOfFrames: long, numberOfChannels: 2, timestamp: 0, data: Float32Array.from([...side, ...side]) });
    encoder.encode(given);
    given.close();
    await encoder.flush();
    encoder.close();
    decoder.configure(config!);
    for (const chunk of coded) decoder.decode(chunk);
    await decoder.flush();
    decoder.close();
    if (fault) throw fault;
    let best = 0,
      most = 0;
    for (let from = at; from + noise.length <= heard.length; from++) {
      const like = noise.reduce((sum, v, i) => sum + v * heard[from + i], 0);
      if (like > most) (most = like), (best = from - at);
    }
    return best;
  })().catch((e) => {
    lead = undefined;
    throw e;
  }));

/** The takes one after another, in a turn again and again, as long as the film; undefined where nothing sounds. */
export async function encodeSound(film: Reel, takes: AudioBuffer[]): Promise<Heard | undefined> {
  const n = framesOf(film),
    c = new OfflineAudioContext(2, (n / RATE) * SOUND_RATE, SOUND_RATE);
  for (let at = 0, i = 0; at < n; i = (i + 1) % takes.length) {
    const source = new AudioBufferSourceNode(c, { buffer: takes[i] }),
      edge = c.createGain(),
      from = at / RATE;
    at += lengthOf(film.takes[i]);
    const to = Math.min(at, n) / RATE;
    edge.gain.setValueAtTime(0, from).linearRampToValueAtTime(1, from + FADE);
    edge.gain.setValueAtTime(1, to - FADE).linearRampToValueAtTime(0, to);
    source.connect(edge).connect(c.destination);
    source.start(from);
  }
  const whole = await c.startRendering(),
    sides = [whole.getChannelData(0), whole.getChannelData(1)];
  if (!sides.some((side) => side.some((v) => Math.abs(v) > SILENCE))) return undefined;
  const heard: Heard = { frames: [], description: new Uint8Array(), samples: whole.length, lead: await leadOf() };
  let fault: unknown;
  const encoder = new AudioEncoder({
    output(chunk, about) {
      const bytes = new Uint8Array(chunk.byteLength);
      chunk.copyTo(bytes);
      heard.frames.push(bytes);
      const own = about?.decoderConfig?.description;
      if (own) heard.description = new Uint8Array(own as ArrayBuffer);
    },
    error: (e) => (fault = e),
  });
  encoder.configure(SOUND);
  for (let at = 0; at < whole.length; at += SOUND_RATE / 10) {
    const part = sides.map((side) => side.subarray(at, at + SOUND_RATE / 10)),
      data = new Float32Array(part[0].length * 2);
    part.forEach((side, i) => data.set(side, i * side.length));
    const given = new AudioData({ format: "f32-planar", sampleRate: SOUND_RATE, numberOfFrames: part[0].length, numberOfChannels: 2, timestamp: Math.round((at / SOUND_RATE) * 1e6), data });
    encoder.encode(given);
    given.close();
  }
  await encoder.flush();
  encoder.close();
  if (fault) throw fault;
  return heard;
}
