// HIYUKI on her own spot in the Studio: a VRM avatar made with Charakuru, exported as a plain GLB
// (public/assets/hiyuki/HIYUKI.glb, not in git: rebuilt by the pipeline in docs/production/assets.md). She is not a fighter:
// no game code knows her, so like the weapon stand (apps/studio/weapons.ts) she stands well away from the fighters,
// on a floor disc of her own, and the camera cuts to her. Her seated and standing performances use offline samples,
// with the cape, hair and ribbon springs baked in, so nothing here simulates. Loaded the first time she is chosen.
// Her katana and its saya (katana.glb, saya.glb, from work/hiyuki-katana) hang sheathed on her left hip, under the
// socket bone katana_hip.L. Clips in HAND (her katana skill from work/hiyuki-katana, mocap plus hand keys) close the fist
// on the grip: while one plays the katana moves to katana_grip.R in her right hand and the saya stays on the hip.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { r1Skills } from "../../projects/studio-demo/content/characters/hiyuki-r1";
import type { combat } from "../../projects/studio-demo/content/characters/hiyuki-combat";
import type { twinSkills } from "../../projects/studio-demo/content/characters/hiyuki-twin";
import type { Clip } from "./timeline";
import { katanaSkill, KATANA_CLIP } from "../../projects/studio-demo/content/characters/hiyuki-katana";
import { actingLayer, performances, recordings } from "../../projects/studio-demo/content/characters/hiyuki-performance";
import { katanaSfx } from "../../projects/studio-demo/content/characters/hiyuki-katana/sfx";
import { iaiAudition } from "../../projects/studio-demo/content/characters/hiyuki-katana/audition";
import { fitCollar, fitGrip } from "../../projects/studio-demo/content/characters/hiyuki-katana/fit";

export const AVATAR = { id: "hiyuki", name: "HIYUKI", sub: "Avatar VRM · Charakuru", url: "/assets/hiyuki/HIYUKI.glb" } as const;
const PROPS = { katana: "/assets/hiyuki/katana.glb", saya: "/assets/hiyuki/saya.glb", hip: "katana_hip.L", grip: "katana_grip.R" } as const;

/** What the clip list calls them, in the order it shows them. */
const NAMES: [clip: string, label: string, loop: boolean, group?: string][] = [
  ["idle", "Đứng chờ", true],
  ["walk", "Đi bộ", true],
  ["cheer", "Cổ vũ", false],
  ["wave_goodbye_01", "Ngồi vẫy tay", false],
  ["ue_katana_iai", "Iai katana (9,9 s)", false, "Tuyết Mai · Kiếm"],
];
const GROUP = "Tripo preset";
/** Clips played with the katana drawn, in her right hand. */
const HAND = new Set(["ue_katana_iai"]);

export function avatarStand(scene: T.Scene, key: T.Light) {
  const at = new T.Vector3(0, 0, -70);
  const holder = new T.Group();
  holder.name = "studio_avatar";
  holder.position.copy(at);
  holder.visible = false;
  scene.add(holder);
  // Her floor: a matte disc that takes her shadow, light or dark with the Studio's ground.
  const floorMaterial = new T.MeshStandardMaterial({ color: 0xd9dbe0, roughness: 0.92 });
  const floor = new T.Mesh(new T.CircleGeometry(2.4, 64), floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  holder.add(floor);
  const body = new T.Group();
  holder.add(body);

  const size = { tall: 1.62, wide: 1.1 };
  let mixer: T.AnimationMixer | null = null;
  let hips: T.Object3D | null = null;
  let headBone: T.Object3D | null = null;
  let katanaProp: T.Object3D | null = null;
  let hipBone: T.Object3D | null = null;
  let gripBone: T.Object3D | null = null;
  // Prepare the skill only when the HIYUKI stand loads.
  const audition = import.meta.env.DEV && ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    ? iaiAudition(KATANA_CLIP) : undefined;
  const skillAudio = katanaSfx(undefined, audition);
  const names = [...NAMES];
  let gestures: Awaited<ReturnType<typeof performances>> = new Map();
  let acting: ReturnType<typeof actingLayer> | undefined;
  let skill: ReturnType<typeof katanaSkill> | null = null;
  let twins: Awaited<ReturnType<typeof twinSkills>> = new Map();
  let r1: Awaited<ReturnType<typeof r1Skills>> | undefined;
  let kit: Awaited<ReturnType<typeof combat>> | undefined;
  let active: ReturnType<typeof twins.get>;
  const wideRest = size.wide;
  const actions = new Map<string, { action: T.AnimationAction; dur: number; loop: boolean; start: T.Vector3 }>();
  let playing = "";
  let inPlace = true;
  let loading: Promise<boolean> | null = null;
  let error = "";
  const v = new T.Vector3(),
    w = new T.Vector3();

  const palette = new Map<T.MeshToonMaterial, T.Color>();
  function toToon(m: T.Material) {
    const s = m as T.MeshStandardMaterial;
    // MToon on the avatar: the lit colour is the texture, the shade colour half of it. Two tones are close enough.
    const toon = new T.MeshToonMaterial({ map: s.map, color: s.color, side: T.DoubleSide, gradientMap: TWO_TONE });
    palette.set(toon, toon.color.clone());
    toon.name = s.name;
    s.dispose();
    return toon;
  }

  function load() {
    skillAudio.preload();
    const loader = new GLTFLoader();
    loading ??= Promise.all([
      recordings(),
      loader.loadAsync(AVATAR.url),
      loader.loadAsync(PROPS.katana),
      loader.loadAsync(PROPS.saya),
      performances().catch((error) => {
        console.warn("HIYUKI: using GLB presets", error);
        return new Map() as typeof gestures;
      }),
      import("../../projects/studio-demo/content/characters/hiyuki-twin").then((module) => module.twinSkills()).catch((error) => {
        console.warn("HIYUKI: katana module unavailable", error);
        return new Map() as typeof twins;
      }),
    ])
      .then(async ([buffers, gltf, katana, saya, samples, moves]) => {
        const model = gltf.scene;
        fitCollar(model);
        model.traverse((o) => {
          const mesh = o as T.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.frustumCulled = false; // skinned: the bind-pose bounds do not follow the clips
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(toToon) : toToon(mesh.material);
        });
        // She faces Blender's -Y, which the glTF export turns into +Z.
        body.add(model);
        hips = model.getObjectByName("hips") ?? null;
        headBone = model.getObjectByName("head") ?? null;
        gestures = samples;
        acting = actingLayer(model, body, gestures, buffers);
        mixer = new T.AnimationMixer(model);
        const movement: typeof NAMES = [];
        for (const [name, { label, loop, group, travel }] of gestures) {
          if (travel) movement.push([name, label, loop, group]);
          else if (!NAMES.some(([base]) => base === name)) names.push([name, label, loop, group]);
        }
        // Timeline group headings follow row order. Keep the GLB walk if acting failed.
        if (movement.length) {
          names.splice(names.findIndex(([id]) => id === "walk"), 1);
          names.splice(names.findIndex(([id]) => id === KATANA_CLIP), 0, ...movement);
        }
        for (const [name, , loop] of names) {
          const clip = gestures.get(name)?.clip ?? gltf.animations.find((c) => c.name === name);
          if (!clip) continue;
          if (name === KATANA_CLIP) fitGrip(clip);
          const action = mixer.clipAction(clip);
          action.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity);
          action.clampWhenFinished = true;
          // Where the hips stand on the clip's first frame, for "Tại chỗ".
          action.play();
          mixer.update(0);
          model.updateMatrixWorld(true);
          const start = hips ? hips.getWorldPosition(new T.Vector3()).sub(holder.position) : new T.Vector3();
          action.stop();
          actions.set(name, { action, dur: clip.duration, loop, start });
        }
        holder.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(model);
        size.tall = box.max.y - box.min.y;
        // The props are modelled in grip space: blade along -Z, cutting edge along +Y. A socket bone carries the blade
        // on its +Y and the edge on its +Z, so a quarter turn about X seats them; the saya shares the sword's space.
        // GLTFLoader drops the dot from node names: katana_hip.L is found as katana_hipL.
        const hip = model.getObjectByName(T.PropertyBinding.sanitizeNodeName(PROPS.hip));
        if (!hip) console.warn("HIYUKI: no socket bone", PROPS.hip);
        hipBone = hip ?? null;
        gripBone = model.getObjectByName(T.PropertyBinding.sanitizeNodeName(PROPS.grip)) ?? null;
        if (!gripBone) console.warn("HIYUKI: no socket bone", PROPS.grip);
        katanaProp = katana.scene;
        katanaProp.name = "katana";
        for (const prop of [katana.scene, saya.scene]) {
          prop.rotation.x = Math.PI / 2;
          prop.traverse((o) => {
            const mesh = o as T.Mesh;
            if (!mesh.isMesh) return;
            mesh.castShadow = true;
            mesh.material = Array.isArray(mesh.material) ? mesh.material.map(toToon) : toToon(mesh.material);
          });
          hip?.add(prop);
        }
        const iai = actions.get(KATANA_CLIP);
        if (iai && hips && gripBone) {
          skill = katanaSkill({ sfx: skillAudio, mixer, action: iai.action, model, grip: gripBone, hips, body, duration: iai.dur });
          const group = skill.group;
          // Compile the detached meshes for the actual HDR pass, between frames.
          const previous = floor.onAfterRender;
          floor.onAfterRender = (renderer, stage, camera) => {
            floor.onAfterRender = previous;
            const target = renderer.getRenderTarget();
            queueMicrotask(() => {
              if (group.parent || !holder.visible) return;
              const old = renderer.getRenderTarget();
              try {
                renderer.setRenderTarget(target);
                void renderer.compileAsync(group, camera, stage);
              } finally {
                renderer.setRenderTarget(old);
              }
            });
          };
        }
        twins = moves;
        for (const [name, { clip, info }] of twins) {
          const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
          action.clampWhenFinished = true;
          actions.set(name, { action, dur: info.dur, loop: false, start: new T.Vector3() });
        }
        if (hips && hipBone && gripBone) {
          try {
            const module = await import("../../projects/studio-demo/content/characters/hiyuki-combat");
            kit = await module.combat(model, mixer, katanaProp, body, holder, at, skillAudio);
            kit.inPlace(inPlace);
          } catch (e) {
            console.warn("HIYUKI: Combat unavailable", e);
          }
        }
        if (hips && gripBone) {
          try {
            const module = await import("../../projects/studio-demo/content/characters/hiyuki-r1");
            r1 = await module.r1Skills(scene, model, body, at);
            r1.inPlace(inPlace);
            for (const [name, { clip }] of r1.moves) {
              fitGrip(clip, true);
              const action = mixer.clipAction(clip).setLoop(T.LoopOnce, 1);
              action.clampWhenFinished = true;
              actions.set(name, { action, dur: clip.duration, loop: false, start: new T.Vector3() });
            }
          } catch (e) {
            console.warn("HIYUKI R1 unavailable", e);
          }
        }
        play("idle");
        return true;
      })
      .catch((e) => {
        error = String(e?.message ?? e);
        console.warn("HIYUKI did not load:", error);
        return false;
      });
    return loading;
  }

  function play(name: string) {
    const a = actions.get(name);
    const combatTake = kit?.takes.get(name);
    if (!a && !combatTake) return false;
    r1?.stop();
    kit?.stop();
    for (const [n, x] of actions) if (n !== name) x.action.stop();
    // The katana is drawn for the sword clips and sheathed for the rest; both sockets share the grip space.
    active?.move.stop();
    active = twins.get(name);
    const socket = combatTake || r1?.moves.has(name) || active || HAND.has(name) ? gripBone : hipBone;
    if (katanaProp && socket && katanaProp.parent !== socket) socket.add(katanaProp);
    // The katana skill brings its dummy and effects, a floor big enough for them and a wider shot.
    const skilled = name === KATANA_CLIP;
    skill?.show(skilled);
    acting?.select(name);
    active?.move.show(body, name);
    r1?.play(name);
    // Leave room for bright additive accents on the pale costume.
    for (const [mat, color] of palette) mat.color.copy(color).multiplyScalar(active ? 0.51 : combatTake || r1?.active ? 0.78 : 1);
    floor.visible = !active && !combatTake && !r1?.active && !(skilled && skill);
    size.wide = active?.move.width ?? (skilled ? 7.5 : wideRest);
    playing = name;
    if (combatTake && kit) {
      size.wide = 3.65;
      kit.play(name);
      return true;
    }
    a!.action.reset().play();
    mixer?.update(0);
    if (r1?.active) { r1.update(0, 0); return true; }
    hold();
    if (skilled) skill?.update(0, false);
    if (active) active.move.update(active.start, 0);
    return true;
  }
  /** "Tại chỗ" keeps the weight transfers, but removes intentional travel. */
  function hold() {
    body.position.set(0, 0, 0);
    at.z = holder.position.z;
    const gesture = gestures.get(playing);
    const travel = inPlace ? undefined : gesture?.travel;
    const half = (travel?.at(-1) ?? 0) / 2;
    floor.position.z = half;
    floor.scale.y = floor.scale.x + half / floor.geometry.parameters.radius;
    // The skill travels 3.4 m and its effects stand round the dummy: she keeps her root motion, centred on the action.
    if (skill && playing === KATANA_CLIP) return void body.position.copy(skill.shift);
    if (gesture) {
      if (travel) {
        const { action, dur } = actions.get(playing)!;
        const f = (action.time / dur) * (travel.length - 1);
        const i = Math.floor(f);
        body.position.z = T.MathUtils.lerp(travel[i], travel[i + 1] ?? travel[i], f - i);
        at.z += body.position.z;
      }
      if (playing === "evade_side" && inPlace) body.position.x = -.354 * T.MathUtils.smoothstep(actions.get(playing)!.action.time, .128, .64);
      return;
    }
    if (active) {
      body.position.z = active.move.shift;
      return;
    }
    const a = actions.get(playing);
    if (!inPlace || !hips || !a) return;
    holder.updateMatrixWorld(true);
    hips.getWorldPosition(v).sub(holder.position);
    w.subVectors(v, a.start);
    body.position.set(-w.x, 0, -w.z);
  }

  return {
    at,
    size,
    holder,
    get error() {
      return error;
    },
    get ready() {
      return !!mixer;
    },
    load,
    show(on: boolean) {
      if (!on && (kit?.active || r1?.active)) play("idle");
      if (!on) skill?.show(false);
      else if (playing === KATANA_CLIP) skill?.show(true);
      if (active && on !== holder.visible) {
        if (on) active.move.show(body, playing);
        else active.move.stop();
      }
      if (on !== holder.visible && acting) {
        acting.select(on ? playing : "");
        if (on) acting.seek(actions.get(playing)?.action.time ?? 0);
      }
      holder.visible = on;
      key.intensity = on ? 2.2 : key.intensity;
      if (on) void load();
    },
    lift(y: number) {
      at.y = y;
      if (holder.position.y !== y) {
        holder.position.y = y;
        kit?.refresh();
        r1?.refresh();
      }
    },
    ground(dark: boolean) {
      floorMaterial.color.set(dark ? 0x232427 : 0xd9dbe0);
    },
    clips(): Clip[] {
      // The mixer exists while the combat kit is still loading. Its final idle
      // selection would interrupt an Iai picked from a partially populated list.
      if (!playing) return [];
      const base = names.filter(([n]) => actions.has(n)).map(([name, label, , group]) => ({
        name, label, group: gestures.get(name)?.group ?? group ?? GROUP,
        tools: name === KATANA_CLIP ? audition?.tools : undefined,
        fps: gestures.has(name) ? 60 : 30, dur: actions.get(name)!.dur,
      }));
      const approved = r1 ? Array.from(r1.moves.values(), entry => entry.info) : [];
      return [...base, ...approved, ...(kit?.takes.values() ?? []), ...Array.from(twins.values(), ({ info }) => info)];
    },
    play,
    now(): { name: string; t?: number; dur?: number } {
      if (kit?.active) return kit.now();
      const a = actions.get(playing);
      if (!a) return { name: "" };
      const t = a.action.time;
      // A one-shot clip that has run out reads as ended, so the timeline's loop starts it again.
      // (three pauses a clamped one-shot action when it reaches its end.)
      if (!a.loop && t >= a.dur && a.action.paused) return { name: "" };
      return { name: playing, t: a.loop ? t % a.dur : Math.min(t, a.dur), dur: a.dur };
    },
    seek(t: number) {
      if (kit?.active) return kit.seek(t);
      const a = actions.get(playing);
      if (!a || !mixer) return;
      a.action.paused = false;
      a.action.time = Math.max(0, Math.min(t, a.dur));
      mixer.update(0);
      if (r1?.active) return r1.update(a.action.time, 0, true);
      hold();
      acting?.seek(a.action.time);
      if (playing === KATANA_CLIP) skill?.update(a.action.time, false);
      if (active) active.move.update(active.start + a.action.time * 60, 0);
    },
    inPlace(on: boolean) {
      inPlace = on;
      kit?.inPlace(on);
      r1?.inPlace(on);
      if (!kit?.active && !r1?.active) hold();
    },
    tick(raw: number, rate: number) {
      let dt = raw * rate;
      if (!holder.visible || !mixer) return;
      if (kit?.active) return kit.tick(dt, rate);
      if (playing === KATANA_CLIP && dt === 0) skillAudio.pause();
      // The first rAF after GLB loading or shader compilation can include the entire
      // setup stall. Never jump over the opening pose and first slash on that tick.
      if ((active || r1?.active || playing === KATANA_CLIP) && actions.get(playing)!.action.time < 0.3 && dt > 0.1)
        dt = 1 / 30;
      mixer.update(dt);
      if (r1?.active) {
        const action = actions.get(playing)!.action;
        return r1.update(action.time, action.paused ? 0 : rate);
      }
      if (gestures.has(playing)) acting?.tick(actions.get(playing)!.action.time, dt > 0);
      hold();
      if (playing === KATANA_CLIP) skill?.update(actions.get(playing)!.action.time, true, rate);
      if (active) {
        const action = actions.get(playing)!.action;
        active.move.update(active.start + action.time * 60, action.paused ? 0 : rate);
      }
    },
    elevation: () => kit?.active || r1?.active ? .145 : active?.move.elevation ?? 0,
    closeUp() {
      if (r1?.active) return r1.shot();
      if (kit?.active) return kit.shot();
      if (active?.move.shot) return active.move.shot(active.start + actions.get(playing)!.action.time * 60);
      if (!active?.move.closeUp || !headBone) return;
      const f = active.start + actions.get(playing)!.action.time * 60;
      if (f < 101 || f >= 170) return;
      const point = headBone.getWorldPosition(v);
      const turn = T.MathUtils.smoothstep(f, 101, 138);
      point.x += T.MathUtils.lerp(0.27, -0.13, turn);
      point.y -= T.MathUtils.lerp(0.11, 0.05, turn);
      return { point, angle: T.MathUtils.lerp(1.41, 0.63, turn) };
    },
    top(): number {
      if (kit?.active) return kit.height;
      if (active) return active.move.top;
      if (playing === KATANA_CLIP) return 3.4;
      if (HAND.has(playing)) return 2.4;
      if (playing === "wave_goodbye_01") return 1.53;
      return playing === "cheer" ? 2.12 : size.tall + 0.05;
    },
    head(): number {
      if (headBone) return headBone.getWorldPosition(v).y;
      return at.y + size.tall * 0.92;
    },
  };
}

// Two tones, as MToon's lit and shade colours (the kit set the shade at 0.51 of the lit colour).
const TWO_TONE = (() => {
  const t = new T.DataTexture(new Uint8Array([130, 130, 130, 255, 255, 255, 255, 255]), 2, 1, T.RGBAFormat);
  t.minFilter = t.magFilter = T.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
