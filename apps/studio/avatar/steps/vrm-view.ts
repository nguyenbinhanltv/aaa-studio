// Xưởng nhân vật, steps 5-7 and Đã xong (round A6): the character's VRM on the workshop's spot, drawn by the Studio's
// one renderer. The VRM is played by the engine's player (packages/avatar/preview-avatar.mjs, the kit's: three-vrm,
// the springs at 60 steps a second, the VRMA motions), the same code that checks an exported VRM in Node
// (tests/avatar-export.mjs). One view is made each time a step shows and gives everything back when it goes
// (stage.ts frees the root after dispose()). What each step does with the figure, every frame:
//   rig          the joint test (normalized pose), a shake of the hips that the springs follow, the bones drawn as
//                Blender's octahedra over the body (standard ones light, swaying ones orange)
//   expressions  the expression on view at its strength, the automatic blink, the mouth shapes read in turn, the eyes
//                turned to a direction with the gaze range applied to the lookAt
//   review       the motion: the walk VRMA, the idle sway, the rest pose or one of the user's VRMA
//   finished     the same, and the expression the preview wears
// Around the agent's last job (../last-job.ts) there are two figures, each read once, when it is first looked at, and kept
// as long as the job can be taken back: only the one on view is in the scene and moves. The other one takes its place at
// the same moment of the motion, with its hair at rest.
import { t } from "../../lang";
import { localTool } from "../../project/authoring";
import type { Worn } from "./part-attachment";
import * as T from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { PreviewAvatar } from "../../../../packages/avatar/preview-avatar.mjs";
import { part } from "../../ui/chunks";
import { effect } from "../../ui/store";
import { tokenColour } from "../../ui/token-colour";
import { errorWords, fileBytes } from "../api";
import type { Around } from "../last-job";
import { jointTurns, stanceOf, turnBones } from "./stances";
import { BLINKS, GAZE, VOWELS, type LateContext, type LatePlace, type LateState } from "./state";

const WALK = new URL("../../../../packages/avatar/assets/elyth-base-walk.vrma", import.meta.url).href;
const fitting = part(() => import("./part-attachment"));
const skin = part(() => import("./skin"));
const engine = part(() => import("../../../../packages/avatar/preview-avatar.mjs"));
/** The last files fetched (the VRM, motions), kept so going through the steps does not fetch them again. */
const fetched = new Map<string, Promise<ArrayBuffer>>();
const KEEP = 6;
function bytesOf(url: string) {
  let p = fetched.get(url);
  if (!p) {
    p = fileBytes(url, { cache: "no-cache" });
    p.catch(() => fetched.delete(url));
    fetched.set(url, p);
    while (fetched.size > KEEP) fetched.delete(fetched.keys().next().value!);
  }
  return p;
}

/** Blender's bone: an octahedron from the head (0) to the tail (y = 1). */
function octahedron() {
  const w = 0.1;
  const p = [
    [0, 0, 0],
    [w, w, w],
    [-w, w, w],
    [-w, w, -w],
    [w, w, -w],
    [0, 1, 0],
  ].map(([x, y, z]) => new T.Vector3(x, y, z));
  const f = [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1];
  const g = new T.BufferGeometry().setFromPoints(f.map((i) => p[i]));
  g.computeVertexNormals();
  return g;
}
const humanNodes = (vrm: VRM) => new Set(Object.keys(vrm.humanoid.humanBones).map((n) => vrm.humanoid.getRawBoneNode(n as never)));

/** How many standard and swaying bones the VRM has (the kit's counts), and its spring chains (joints whose parent is
 *  not a joint). */
function boneCounts(vrm: VRM) {
  const hum = humanNodes(vrm);
  const joints = [...(vrm.springBoneManager?.joints ?? [])];
  const bones = new Set(joints.map((j) => j.bone));
  return {
    bones: Object.keys(vrm.humanoid.humanBones).length,
    springs: joints.filter((j) => !hum.has(j.bone)).length,
    chains: joints.filter((j) => !bones.has(j.bone.parent!)).length,
  };
}

/** The bones over the body, hanging on the VRM's own nodes (freed with the VRM). */
function buildBones(vrm: VRM) {
  const geo = octahedron();
  const edges = new T.EdgesGeometry(geo);
  const mat = (c: `--${string}`, l: `--${string}`) => ({
    solid: new T.MeshBasicMaterial({ color: tokenColour(c), transparent: true, opacity: 0.5, depthTest: false, depthWrite: false }),
    line: new T.LineBasicMaterial({ color: tokenColour(l), transparent: true, opacity: 0.95, depthTest: false }),
  });
  const M = { std: mat("--st-ink-joint", "--st-ink-joint-edge"), spr: mat("--st-ink-spring", "--st-ink-spring-edge") };
  const octa = { std: [] as T.Object3D[], spr: [] as T.Object3D[] };
  vrm.scene.updateMatrixWorld(true);
  const W = (n: T.Object3D) => n.getWorldPosition(new T.Vector3());
  const add = (bone: T.Object3D, tail: T.Vector3, kind: "std" | "spr") => {
    const local = bone.worldToLocal(tail.clone());
    const len = local.length();
    if (len < 1e-4) return;
    const g = new T.Group();
    g.userData.aid = true;
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), local.normalize());
    g.scale.setScalar(len);
    const s = new T.Mesh(geo, M[kind].solid);
    const l = new T.LineSegments(edges, M[kind].line);
    s.renderOrder = l.renderOrder = 31;
    g.add(s, l);
    g.visible = false;
    bone.add(g);
    octa[kind].push(g);
  };
  const leaf = (b: T.Object3D, scale = 0.5) => {
    const p = W(b);
    const d = p.clone().sub(W(b.parent!));
    return p.add(d.normalize().multiplyScalar(T.MathUtils.clamp(d.length() * scale, 0.02, 0.14)));
  };
  const h = vrm.humanoid;
  const names = Object.keys(h.humanBones).filter((n) => !/Eye|jaw/.test(n));
  const node = (n: string) => h.getRawBoneNode(n as never);
  const hum = humanNodes(vrm);
  const rank = (n: string) => (/UpperLeg|Shoulder/.test(n) ? 2 : /Thumb|Index|Ring|Little/.test(n) ? 1 : 0);
  for (const n of names) {
    const b = node(n);
    if (!b) continue;
    const kids = names.filter((m) => node(m)?.parent === b).sort((a, c) => rank(a) - rank(c));
    add(b, kids.length ? W(node(kids[0])!) : leaf(b), "std");
  }
  for (const j of vrm.springBoneManager?.joints ?? []) {
    if (hum.has(j.bone)) continue;
    add(j.bone, j.child ? W(j.child) : leaf(j.bone, 0.6), "spr");
  }
  return octa;
}

/** The automatic blink (the kit's): now and then the eyes close quickly, stay shut a moment and open a little slower. */
class Blink {
  t0 = -1;
  next = -1;
  again = false;
  weight(now: number) {
    const ease = (x: number) => x * x * (3 - 2 * x);
    if (this.next < 0) this.next = now + 1 + Math.random() * 2;
    if (this.t0 < 0) {
      if (now < this.next) return 0;
      this.t0 = now;
    }
    const t = now - this.t0;
    if (t < 0.06) return ease(t / 0.06);
    if (t < 0.1) return 1;
    if (t < 0.2) return 1 - ease((t - 0.1) / 0.1);
    this.t0 = -1;
    if (this.again) {
      this.again = false;
      this.next = now + 0.08 + Math.random() * 0.08;
    } else {
      this.next = now + 2 + Math.random() * 4;
      this.again = Math.random() < 0.2;
    }
    return 0;
  }
}

/** U2.7: the lit colour of each MToon material by name, as drawn (the tests compare it with Nhân vật's stand). */
function litColours(root: T.Object3D) {
  const out: Record<string, number[]> = {};
  root.traverse((o) => {
    const mesh = o as T.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const mt = m as T.Material & { color?: T.Color; shadeColorFactor?: T.Color };
      if (mt.color && mt.shadeColorFactor && !(m.name in out)) out[m.name] = mt.color.toArray().map((x) => +x.toFixed(4));
    }
  });
  return out;
}

/** One VRM, read and ready to stand on the stage. */
interface Figure {
  url: string;
  /** In the root while it is on view. */
  group: T.Group;
  player: PreviewAvatar;
  vrm: VRM;
  facts: NonNullable<ReturnType<LateState["facts"]>>;
  octa: ReturnType<typeof buildBones> | null;
  gazeBase: number[] | null;
  rest: Map<T.Object3D, T.Quaternion>;
  /** The motion it has, and which asking that was. */
  motion: string;
  turn: number;
}
/** Steps of a 60th of a second in which the hair of a figure that comes on view hangs down. */
const SETTLE = 30;

/** A short word for a VRMA file name (the motion's id). */
const vrmaName = (id: string) => (id === "walk" ? "elyth-base-walk.vrma" : id + ".vrma");

export function vrmStepView(place: LatePlace, s: LateState, c: LateContext, last: Around) {
  const root = new T.Group();
  root.name = "avatar_vrm_" + place;
  const figures = new Map<string, Figure>(),
    reading = new Set<string>();
  /** The figure on view, and the file of the one that should be. */
  let fig: Figure | null = null;
  let wanted: string | null = null;
  let disposed = false;
  let loading = 0;
  let idleT = 0;
  let turned = turnBones();
  let jointsSeen: unknown = null,
    stanceSeen: string | null = null;
  let shakeLeft = 0;
  let shakeSeen = s.shake.peek();
  let saySeen = s.say.peek();
  let sayT = -1;
  let clock = 0;
  const blink = new Blink();
  const headAt = new T.Vector3();
  let review: ReturnType<typeof import("./skin").reviewRig> | undefined;
  const inspect = async () => {
    if (!fig || place !== "rig") return;
    if (review) return review;
    const now = fig;
    const [module, file] = await Promise.all([skin(), bytesOf(now.url)]);
    if (disposed || fig !== now) return;
    return review ??= module.reviewRig(now.vrm, file, root, s);
  };
  let accessory: Worn | undefined, changing = 0;
  async function fitOnReview(now: Figure, ticket: number) {
    try {
      const [kit, bytes] = await Promise.all([fitting(), bytesOf(now.url)]);
      if (disposed || changing !== ticket || now !== fig) return;
      const pick = kit.forReview(c.chosen.peek()?.id, bytes);
      if (!pick) return;
      const worn = await kit.wearPart({ vrm: now.vrm, parent: root }, pick.model, pick.lod);
      if (disposed || changing !== ticket || now !== fig || c.reviewing.peek() || c.locked.peek()) worn.dispose();
      else accessory = worn;
    } catch {
      if (!disposed && changing === ticket) c.toast(t("Cannot fit the part to this preview."));
    }
  }
  function release() {
    changing++;
    accessory?.dispose();
    accessory = undefined;
    review?.dispose();
    review = undefined;
    if (s.inspectSkin.peek()) s.inspectSkin.set(false);
  }

  /** Of use: the one that should be on view, the character's own, and the one from the other side of its last job. */
  const ofUse = (url: string) => url === wanted || url === s.detail.peek()?.files.vrm || url === last.other.peek()?.files.vrm;
  function free(f: Figure) {
    f.turn++;
    f.player.dispose();
    f.group.removeFromParent();
    if (figures.get(f.url) === f) figures.delete(f.url);
  }
  function sweep() {
    for (const f of [...figures.values()]) if (f !== fig && !ofUse(f.url)) free(f);
  }
  function show(next: Figure | null) {
    const was = fig;
    if (next === was) return;
    release();
    fig = next;
    if (was) root.remove(was.group);
    // Another character stands in its own first pose from its first frame on, not in the pose of the one before.
    else (turned = turnBones()), (stanceSeen = null);
    if (next) {
      const from = was?.player.action,
        to = next.player.action;
      if (from && to && was.motion === next.motion) to.time = from.time % to.getClip().duration;
      root.add(next.group);
      if (place === "review" && localTool("partStudy") && !c.reviewing.peek() && !c.locked.peek()) {
        void fitOnReview(next, changing);
      }
      pose(next, 0);
      next.player.mixer?.update(0);
      next.vrm.update(0);
      next.vrm.springBoneManager?.reset();
      for (let i = 0; i < SETTLE; i++) next.vrm.update(1 / 60);
    }
    s.facts.set(next?.facts ?? null);
    sweep();
  }

  /** Reads a VRM into a figure of its own, with the motion chosen. */
  async function read(url: string): Promise<Figure | null> {
    const [{ PreviewAvatar }, bytes] = await Promise.all([engine(), bytesOf(url)]);
    if (disposed) return null;
    const group = new T.Group(),
      player = new PreviewAvatar({ scene: group });
    player.setActive(true);
    try {
      if (!(await player.loadVRM(new File([bytes], "review.vrm"))) || !player.vrm) return null;
      const vrm = player.vrm;
      // U2.7: the look Nhân vật gives the same VRM (the stage says which, apps/studio/characters/vrm.ts).
      c.stage.look(vrm.scene);
      const n = boneCounts(vrm);
      const ap = vrm.lookAt?.applier as unknown as { rangeMapHorizontalOuter?: { outputScale: number }; rangeMapHorizontalInner: { outputScale: number }; rangeMapVerticalUp: { outputScale: number }; rangeMapVerticalDown: { outputScale: number } } | undefined;
      const maps = ap?.rangeMapHorizontalOuter ? [ap.rangeMapHorizontalOuter, ap.rangeMapHorizontalInner, ap.rangeMapVerticalUp, ap.rangeMapVerticalDown] : null;
      const meta = vrm.meta as { metaVersion?: string; name?: string; title?: string; authors?: string[]; author?: string };
      const rest = new Map<T.Object3D, T.Quaternion>();
      for (const b of ["leftEye", "hips"] as const) {
        const node = vrm.humanoid.getRawBoneNode(b);
        if (node) rest.set(node, node.quaternion.clone());
      }
      for (const j of vrm.springBoneManager?.joints ?? []) rest.set(j.bone, j.bone.quaternion.clone());
      const f: Figure = {
        url,
        group,
        player,
        vrm,
        facts: {
          spec: meta.metaVersion === "1" ? "VRM 1.0" : "VRM 0.x",
          bones: n.bones,
          springs: n.springs,
          chains: n.chains,
          expressions: (vrm.expressionManager?.expressions ?? []).map((e) => e.expressionName),
          gaze: !!maps,
          fingers: !!vrm.humanoid.getRawBoneNode("leftIndexProximal"),
          outer: maps ? maps[0].outputScale : 0,
          name: meta.name ?? meta.title ?? "",
          authors: meta.authors ?? (meta.author ? [meta.author] : []),
          bytes: bytes.byteLength,
        },
        octa: place === "rig" ? buildBones(vrm) : null,
        gazeBase: maps ? maps.map((m) => m.outputScale) : null,
        rest,
        motion: "",
        turn: 0,
      };
      if (place === "review" || place === "finished") await motion(f, s.motion.peek());
      return f;
    } catch (e) {
      player.dispose();
      throw e;
    }
  }
  async function want(url: string | null) {
    wanted = url;
    const f = url ? figures.get(url) : null;
    if (!url || f) return show(f ?? null);
    if (reading.has(url)) return;
    reading.add(url);
    loading++;
    try {
      const made = await read(url);
      if (!made) return;
      if (disposed || !ofUse(url)) return free(made);
      figures.set(url, made);
      if (wanted === url) show(made);
    } catch (e) {
      if (disposed || wanted !== url) return;
      show(null);
      c.toast(t("Could not load the preview VRM: {e}", { e: errorWords(e) }));
    } finally {
      reading.delete(url);
      loading--;
    }
  }
  const stopWatch = effect(() => {
    const now = s.detail()?.files.vrm ?? null,
      other = last.look();
    void last.other();
    const next = other ? other.files.vrm : now;
    if (next !== wanted) void want(next);
    sweep();
  });

  /** Chạy thử and Đã xong: start the motion chosen (a VRMA is fetched once, and bound once per choice and figure). */
  async function motion(f: Figure, id: string) {
    const p = f.player,
      my = ++f.turn;
    f.motion = id;
    p.stop();
    p.clearMotion();
    if (f === fig) idleT = 0;
    if (id === "idle" || id === "pose") return;
    const where = id === "walk" ? WALK : s.motions.peek().find((m) => m.id === id)?.url;
    if (!where) return;
    loading++;
    try {
      const bytes = await bytesOf(where);
      if (disposed || my !== f.turn) return;
      if (await p.loadVRMA(new File([bytes], vrmaName(id)))) {
        p.play();
        p.playing = s.playing.peek();
      }
    } catch (e) {
      if (!disposed && my === f.turn && f.url === wanted) c.toast(t("Could not play this motion: {e}", { e: errorWords(e) }));
    } finally {
      loading--;
    }
  }

  function faces(vrm: VRM, name: string, weight: number, blinking: boolean) {
    const em = vrm.expressionManager;
    if (!em) return;
    for (const e of em.expressions) em.setValue(e.expressionName, 0);
    if (name && em.getExpression(name)) em.setValue(name, weight);
    if (blinking && !BLINKS.includes(name) && em.getExpression("blink")) em.setValue("blink", blink.weight(clock));
  }

  /** What the step does with the figure, `dt` seconds later. */
  function pose(f: Figure, dt: number) {
    const { vrm, player, gazeBase, octa } = f;
    const hum = vrm.humanoid;
    // The gaze range: the file's ranges times the one set in Biểu cảm (what the export writes).
    const ap = vrm.lookAt?.applier as unknown as Record<string, { outputScale: number }> | undefined;
    if (gazeBase && ap) {
      // The other state around the last job has a range of its own.
      const k = last.look.peek()?.gazeScale ?? s.gazeScale.peek();
      ["rangeMapHorizontalOuter", "rangeMapHorizontalInner", "rangeMapVerticalUp", "rangeMapVerticalDown"].forEach((key, i) => (ap[key].outputScale = gazeBase![i] * k));
    }
    if (vrm.lookAt) {
      vrm.lookAt.autoUpdate = false;
      const [yaw, pitch] = place === "expressions" ? GAZE[s.gaze.peek()] : GAZE.front;
      vrm.lookAt.yaw = yaw;
      vrm.lookAt.pitch = pitch;
    }
    if (place === "rig") {
      const joints = s.joints.peek(),
        stance = s.stance.peek();
      if (joints !== jointsSeen || stance !== stanceSeen) {
        review?.refresh();
        turned.aim(stanceOf(stance)?.[2] ?? jointTurns(joints), stanceSeen !== null && stance !== stanceSeen);
        jointsSeen = joints;
        stanceSeen = stance;
      }
      hum.resetNormalizedPose();
      turned.step(vrm, dt);
      if (s.shake.peek() !== shakeSeen) {
        shakeSeen = s.shake.peek();
        shakeLeft = 1;
      }
      if (shakeLeft > 0) {
        shakeLeft = Math.max(0, shakeLeft - dt * 1.4);
        const hips = hum.getNormalizedBoneNode("hips");
        if (hips) hips.rotation.y = Math.sin(shakeLeft * 24) * 0.35 * shakeLeft;
      }
      if (octa) {
        const std = s.bones.peek(),
          spr = s.springs.peek();
        for (const g of octa.std) if (g.visible !== std) g.visible = std;
        for (const g of octa.spr) if (g.visible !== spr) g.visible = spr;
      }
    } else if (place === "expressions") {
      hum.resetNormalizedPose();
      if (s.say.peek() !== saySeen) {
        saySeen = s.say.peek();
        sayT = 0;
      }
      let name = s.face.peek(),
        weight = s.strength.peek();
      if (sayT >= 0) {
        const vowels = VOWELS.filter((v) => vrm.expressionManager?.getExpression(v));
        const i = Math.floor(sayT / 0.38);
        sayT += dt;
        if (i < vowels.length) (name = vowels[i]), (weight = 1);
        else sayT = -1;
      }
      faces(vrm, name, weight, s.blink.peek());
    } else {
      const want = s.motion.peek();
      if (want !== f.motion) void motion(f, want);
      const go = s.playing.peek();
      if (player.action) player.playing = go;
      if (want === "idle") {
        if (go) idleT += dt;
        // A VRM 0.x has x and z the other way round (./stances.ts).
        const side = vrm.meta.metaVersion === "0" ? -1 : 1,
          sw = Math.sin(idleT * 1.6) * side;
        hum.getNormalizedBoneNode("leftUpperArm")?.rotation.set(0, 0, -1.15 * side);
        hum.getNormalizedBoneNode("rightUpperArm")?.rotation.set(0, 0, 1.15 * side);
        hum.getNormalizedBoneNode("chest")?.rotation.set(sw * 0.03, 0, 0);
        hum.getNormalizedBoneNode("head")?.rotation.set(-sw * 0.02, Math.sin(idleT * 0.7) * 0.08, 0);
      } else if (want === "pose") hum.resetNormalizedPose();
      faces(vrm, place === "finished" ? s.look.peek() : "", 1, false);
    }
  }
  function tick(dt: number) {
    clock += dt;
    if (!fig) return;
    pose(fig, dt);
    fig.player.tick(dt);
    accessory?.tick(dt);
    review?.tick(dt, turned.moving() || shakeLeft > 0, c.stage.camera());
  }

  return {
    root,
    tick,
    inspect,
    loading: () => loading > 0,
    head() {
      const head = fig?.vrm.humanoid.getNormalizedBoneNode("head");
      return head ? head.getWorldPosition(headAt).y + 0.06 : null;
    },
    /** The figure, for the approved picture over it (./reference.ts): none while it is on its way out of a pose, as its
     *  height is not the picture's then. */
    solid: () => (fig && !(place === "rig" && turned.moving()) ? { root: fig.vrm.scene, head: fig.vrm.humanoid.getRawBoneNode("head") } : null),
    dispose() {
      disposed = true;
      stopWatch();
      release();
      for (const f of [...figures.values()]) free(f);
      fig = null;
      if (s.facts.peek()) s.facts.set(null);
    },
    /** What the figure does now, in numbers (for __studio.avatar.late.probe() and the tests). */
    probe() {
      if (!fig) return null;
      const { vrm, player, rest, octa } = fig;
      const turn = (n: T.Object3D | null | undefined, from = new T.Quaternion()) => (n ? +T.MathUtils.radToDeg(n.quaternion.angleTo(from)).toFixed(2) : null);
      const raw = (b: string) => vrm.humanoid.getRawBoneNode(b as never);
      const eye = raw("leftEye");
      const hair = [...(vrm.springBoneManager?.joints ?? [])][0]?.bone;
      let morph = 0;
      vrm.scene.traverse((o) => {
        for (const v of (o as T.Mesh).morphTargetInfluences ?? []) morph = Math.max(morph, v);
      });
      return {
        place,
        url: fig.url,
        /** How many are read: the one on view, and the one from the other side of the last job. */
        figures: figures.size,
        motion: fig.motion,
        clip: player.action ? +player.action.time.toFixed(3) : null,
        clipLength: player.action?.getClip().duration ?? null,
        playing: !!player.playing,
        leftUpperArm: turn(vrm.humanoid.getNormalizedBoneNode("leftUpperArm")),
        leftUpperLeg: turn(vrm.humanoid.getNormalizedBoneNode("leftUpperLeg")),
        hips: turn(raw("hips"), rest.get(raw("hips")!)),
        leftEye: turn(eye, eye ? rest.get(eye) : undefined),
        hair: turn(hair, hair ? rest.get(hair) : undefined),
        morph: +morph.toFixed(3),
        /** Every standard bone as it stands in the world: its place, then its turn as a quaternion. */
        bones: Object.fromEntries(
          Object.keys(vrm.humanoid.humanBones).flatMap((b) => {
            const n = raw(b);
            if (!n) return [];
            const p = n.getWorldPosition(new T.Vector3()),
              q = n.getWorldQuaternion(new T.Quaternion());
            return [[b, [...p.toArray(), ...q.toArray()]]];
          }),
        ),
        bonesShown: octa ? octa.std.filter((g) => g.visible).length : 0,
        springsShown: octa ? octa.spr.filter((g) => g.visible).length : 0,
        lookOuter: (vrm.lookAt?.applier as unknown as { rangeMapHorizontalOuter?: { outputScale: number } } | undefined)?.rangeMapHorizontalOuter?.outputScale ?? null,
        look: litColours(vrm.scene),
      };
    },
  };
}
