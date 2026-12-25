// Both the motion tracks and the sword path use the local clock of the full clip.
import { say } from "../../../../../packages/project-api/words";
import { named } from "../hiyuki-words";
import * as T from "three";
import { darkSurroundings } from "../../../../../packages/project-api/environment";
import { combatAudio } from "../../../runtime/audio/combatAudioEngine";
import type { Clip } from "../../../../../packages/project-api/scene";
import { create as rose } from "../../effects/hiyuki-twin/rose.mjs";
import { create as jade } from "../../effects/hiyuki-twin/rift.mjs";

import { create as violet } from "../../effects/hiyuki-twin/void.mjs";
import { create as moon } from "../../effects/hiyuki-twin/crescent.mjs";

import { create as star } from "../../effects/hiyuki-twin/constellation.mjs";
import { lightning, water, pathFor } from "../../effects/hiyuki-twin/elements.mjs";
import { elements } from "./elements";
import { fitGrip } from "../hiyuki-katana/fit";
import { clearBlade, fitJade } from "./grip";
import { bindFlashes } from "../hiyuki-katana/flash";
import { petals } from "../../effects/hiyuki-combat/petals.mjs";

const FPS = 60;
type Part = { name: string; start: number; end: number; label: string };
type Motion = {
  clip: Parameters<typeof T.AnimationClip.parse>[0] | T.AnimationClip;
  parts: Part[];
  hits: number[];
  arc: number[][][];
};

async function motion(url: URL): Promise<Motion> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw Error(url.pathname + " " + response.status);
  const bytes = await response.arrayBuffer();
  // Some static servers already decompress .gz assets.
  const data = new Blob([bytes]).stream();
  return new Response(new Uint8Array(bytes)[0] === 31 ? data.pipeThrough(new DecompressionStream("gzip")) : data).json();
}

// Reuse each track's underlying samples. Keep the final boundary pose so that
// interpolation right up to the cut matches the full clip, also at ¼ speed.
function slice(full: T.AnimationClip, { name, start, end }: Part) {
  if (name === full.name) return full;
  const times = Float32Array.from({ length: end - start + 1 }, (_, i) => i / FPS);
  const tracks = full.tracks.map((track) => {
    if (track.times.length === 1) return track;
    const size = track.getValueSize();
    const Track = track instanceof T.QuaternionKeyframeTrack ? T.QuaternionKeyframeTrack
      : track instanceof T.VectorKeyframeTrack ? T.VectorKeyframeTrack : T.NumberKeyframeTrack;
    return new Track(track.name, times, track.values.subarray(start * size, (end + 1) * size));
  });
  return new T.AnimationClip(name, (end - start) / FPS, tracks);
}

function kit(data: Motion, url: URL, track: string, create: typeof rose, shift: number, width: number, top: number) {
  // The export omits the random UUID. Three caches actions by UUID on the shared mixer.
  const full = data.clip instanceof T.AnimationClip ? data.clip : T.AnimationClip.parse({ ...data.clip, uuid: T.MathUtils.generateUUID() });
  // The last GLB key is float32. Use the exact frame count for both LoopOnce and
  // the timeline, otherwise Jade clamps just short of its end and never restarts.
  full.duration = data.parts[0].end / FPS;
  fitGrip(full, true); // Chapters and Moon variants share the corrected arrays.
  if (create === jade) fitJade(full);
  if (create === rose || create === water) clearBlade(full, create === water ? "water" : "rose");
  const fx = create(data.arc.map((pair) => pair.map((xyz) => new T.Vector3().fromArray(xyz))));
  fx.root.name = full.name + "_fx";
  // Only this move gets a low-key stage. The neutral Studio floor washes out additive trails.
  const green = create === jade;
  // Optical flares extend below the sword. The ground must not slice a billboard in half.
  fx.root.traverse((object) => {
    if (object instanceof T.Mesh && object.material.uniforms?.rays) object.material.depthTest = false;
  });
  const floor = new T.Mesh(new T.PlaneGeometry(90, 90), new T.MeshStandardMaterial({
    color: green ? 0x242c36 : 0x26232b, metalness: 0.23, roughness: 0.72, fog: false,
  }));
  floor.material.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec2 floorPos;\n" + s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n floorPos=position.xy;");
    s.fragmentShader = "varying vec2 floorPos;\n" + s.fragmentShader.replace("#include <opaque_fragment>", `
      vec2 p = mat2(.955,.296,-.296,.955)*floorPos*1.55;
      float noise = fract(sin(dot(floor(p*134.), vec2(45.12,27.63)))*21453.);
      float tile = mod(floor(p.x)+floor(p.y),2.);
      outgoingLight *= (.06 + .93*exp(-.024*dot(floorPos,floorPos))) * (${green ? ".85+.13*noise" : ".52+.33*tile+.09*noise"});
      #include <opaque_fragment>`);
  };
  floor.material.customProgramCacheKey = () => full.name;
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.userData.floor = true;
  const backdrop = darkSurroundings(new T.Mesh(new T.SphereGeometry(42, 24, 12),
    new T.MeshBasicMaterial({ side: T.BackSide, color: 0x090c15, fog: false })));
  const elevation = green ? 0.50 : create === moon ? 0.24 : create === star ? 0.28 : 0.33;
  const sound = new Audio();
  sound.preload = "none";
  sound.src = url.href;
  sound.preservesPitch = true;
  let connected = false;
  let failed = false;
  // Space out the numbered headings on narrow timelines. Individual hits and all
  // chapters remain available through the orange hit marks and the clip list.
  const shot = pathFor(create, fx.root);
  const beats = shot ? data.parts.slice(1).map((_, i) => i + 1) :
    create === star ? [1, 3, 5, 8, 9, 11, 13] : create === violet ? [1, 2, 3, 5, 7, 10, 12] :
    create === moon ? [1, 2, 4, 6, 8, 9] : green ? [1, 2, 5, 7, 8, 10, 11] : [1, 2, 8, 9, 11, 12];
  const parts = data.parts.map((part, index) => {
    const { start, end, name, label } = part;
    const info: Clip = {
      name, fps: FPS, dur: (end - start) / FPS,
      label: index ? name + " · " + named(label) : named(label),
      group: "Tuyết Mai · " + (index ? named(data.parts[0].label) : say("Sword", "Kiếm")), // words: name
      hits: data.hits.filter((f) => f >= start && f < end).map((f) => (f - start) / FPS),
      phases: index ? undefined : beats.map((i) => [data.parts[i].start / FPS, named(data.parts[i].label)]),
    };
    return { info, start, clip: slice(full, part) };
  });
  // A second or third take uses the same rig, clock, audio and floor. Allocate
  // its particle buffers only on the first selection of that particular look.
  const variants = new Map<number, typeof fx>();
  // A single release per performance. The follow-through inherits the
  // blade direction even when seeking directly into a numbered chapter.
  const finish = data.hits[data.hits.length - 1];
  const origin = new T.Vector3().fromArray(data.arc[finish][1]);
  const tangent = new T.Vector3().fromArray(data.arc[finish + 1][1])
    .sub(new T.Vector3().fromArray(data.arc[finish - 1][1]));
  const flowers = new T.Group();
  const release = petals(flowers);
  const initialized = new WeakSet<T.Object3D>();
  let current = fx;
  if (create === moon) {
    for (const version of [2, 3]) {
      const name = full.name + "_0" + version;
      const clip = new T.AnimationClip(name, full.duration, full.tracks);
      parts.push({ clip, start: 0, info: { ...parts[0].info, name, label: named(data.parts[0].label) + " · V0" + version, group: say("Tuyết Mai · Hồng Nguyệt · Variants", "Tuyết Mai · Hồng Nguyệt · Biến thể"), phases: undefined } }); // words: name
    }
  }
  function stop() {
    sound.pause();
    current.root.removeFromParent();
  }
  function show(body: T.Group, name: string) {
    current = fx;
    if (create === moon && /^Hiyuki_Moon_0[23]$/.test(name)) {
      const version = Number(name.slice(-1));
      if (!variants.has(version)) {
        const variant = moon(data.arc.map(pair => pair.map(xyz => new T.Vector3().fromArray(xyz))), version);
        variant.root.name = name + "_fx";
        variants.set(version, variant);
      }
      current = variants.get(version)!;
    }
    current.root.add(floor, backdrop, flowers);
    body.add(current.root);
    combatAudio.unlock();
    if (!connected) {
      combatAudio.attachStudioAudio(sound, track);
      connected = true;
    }
    failed = false;
  }
  function update(frame: number, rate: number) {
    current.seek(Math.min(frame, data.arc.length - 1.001), true);
    // Water and Lightning create their material pools on the first seek.
    if (!initialized.has(current.root)) {
      bindFlashes(current.root);
      initialized.add(current.root);
    }
    release(origin, tangent, frame - finish, green ? 3 : 2);
    // Stop for scrubs and background tabs. Resume from the pose, never from a queued cue.
    if (!rate || document.hidden || failed || combatAudio.isMuted) {
      if (!sound.paused) sound.pause();
      return;
    }
    const time = frame / FPS;
    if (sound.playbackRate !== rate) sound.playbackRate = rate;
    if (sound.paused || (!sound.seeking && Math.abs(sound.currentTime - time) > 0.09)) sound.currentTime = time;
    if (sound.paused) void sound.play().catch((error) => {
      if (error.name !== "AbortError") {
        failed = true;
        console.warn("HIYUKI " + full.name, error);
      }
    });
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) sound.pause(); });
  return { parts, shift, width, top, elevation, show, update, stop, shot, closeUp: create === star };
}

export async function twinSkills() {
  const loaded = await Promise.allSettled([
    motion(new URL("./violet.json.gz", import.meta.url)).then((data) =>
      kit(data, new URL("./violet.mp3", import.meta.url), "hiyuki-twin-violet", violet, 0, 7.65, 2.76)),
    motion(new URL("./moon.json.gz", import.meta.url)).then((data) =>
      kit(data, new URL("./moon.mp3", import.meta.url), "hiyuki-twin-moon", moon, 0, 7.45, 2.83)),
    motion(new URL("./star.json.gz", import.meta.url)).then((data) =>
      kit(data, new URL("./star.mp3", import.meta.url), "hiyuki-twin-star", star, 0, 10.24, 2.5)),
    motion(new URL("./unity.json.gz", import.meta.url)).then((data) =>
      kit(data, new URL("./unity.mp3", import.meta.url), "hiyuki-twin-unity", rose, -1.0, 7.1, 2.2)),
    motion(new URL("./jade.json.gz", import.meta.url)).then((data) =>
      kit(data, new URL("./jade.mp3", import.meta.url), "hiyuki-twin-jade", jade, 0, 8.8, 2.35)),
    elements(new URL("./lightning.bin.gz", import.meta.url)).then(data =>
      kit(data, new URL("./lightning.ogg", import.meta.url), "hiyuki-twin-lightning", lightning, -2, 8.1, 3.6)),
    elements(new URL("./water.bin.gz", import.meta.url)).then(data =>
      kit(data, new URL("./water.ogg", import.meta.url), "hiyuki-twin-water", water, -4, 12.8, 4.3)),
  ]);
  const kits = loaded.flatMap((entry) => {
    if (entry.status === "fulfilled") return [entry.value];
    console.warn("HIYUKI: cannot load katana motion", entry.reason);
    return [];
  });
  // Put complete moves next to Iai. Chapters follow in their source order.
  const entries = kits.flatMap((move) => move.parts.map((p) => ({ ...p, move })));
  entries.sort((a, b) => Number(!!b.info.phases) - Number(!!a.info.phases));
  return new Map(entries.map((entry) => [entry.info.name, entry]));
}
