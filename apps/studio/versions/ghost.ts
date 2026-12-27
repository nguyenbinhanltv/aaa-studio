// The clip as it was, on the stage (docs/planning/studio-next.md, CP3): a second body of the model, its bones turned from the
// kept motion on the clock of the clip that plays. Over the model it shows only where the two differ, in one colour, because
// the model itself hides what stands in the same place: a small fix of a hand would be lost in a body tinted whole. Beside
// it, it is drawn as the model is, in its own look or in a material mode, on the left as the camera sees it.
// The shapes and the pictures are the model's own, never copied. Nothing here is the project's: rig, book and costs leave out
// what is marked as the Studio's.
import * as T from "three";
import { isEdge, isStudio, layersOf, markStudio } from "../characters/model";
import { renderHooks } from "../renderhooks";
import { tokenColour } from "../ui/token-colour";
import { nodeAt, shapeAt, type Motion, type Part, type Reading } from "./pose";

export type View = "over" | "beside" | "off";

/** The lowest object that holds the skins on stage and their bones: the model. */
export function modelOf(skins: readonly T.SkinnedMesh[]): T.Object3D | null {
  const above = (o: T.Object3D) => {
    const up: T.Object3D[] = [];
    for (let p: T.Object3D | null = o; p; p = p.parent) up.push(p);
    return up;
  };
  const [first] = skins;
  if (!first) return null;
  const bones = new Set(above(first.skeleton.bones[0]));
  return above(first).find((o) => bones.has(o) && !(o as T.Bone).isBone && !(o as T.Mesh).isMesh && o.parent) ?? null;
}
/** How large the body is in metres as it was bound to its bones, whatever it does now: from its first bone to its last. */
export function sizeOf([skin]: readonly T.SkinnedMesh[]) {
  const { bones, boneInverses } = skin.skeleton,
    box = new T.Box3(),
    at = new T.Matrix4(),
    p = new T.Vector3();
  for (const m of boneInverses) box.expandByPoint(p.setFromMatrixPosition(at.copy(m).invert()));
  box.getSize(p);
  return Math.max(p.x, p.y, p.z) * at.multiplyMatrices(bones[0].matrixWorld, boneInverses[0]).getMaxScaleOnAxis();
}
/** The nodes that move something one sees: the bones of its skins, its meshes, and all these hang on. By name, of two with
 *  one name the first, as three's own clips find them. */
export function readingOf(root: T.Object3D): Reading {
  const used = new Set<T.Object3D>(),
    use = (o: T.Object3D | null) => {
      for (; o && o !== root && !used.has(o); o = o.parent) used.add(o);
    },
    nodes = new Map<string, T.Object3D>();
  own(root, (o) => {
    if ((o as T.Mesh).isMesh) use(o);
    if ((o as T.SkinnedMesh).isSkinnedMesh) (o as T.SkinnedMesh).skeleton.bones.forEach(use);
  });
  own(root, (o) => void (used.has(o) && o.name && !nodes.has(o.name) && nodes.set(o.name, o)));
  return { nodes, faces: [...nodes.values()].filter((o): o is T.Mesh => !!(o as T.Mesh).morphTargetInfluences?.length) };
}
/** Everything of the model, without what the Studio hung on it. */
function own(o: T.Object3D, see: (o: T.Object3D) => void) {
  see(o);
  for (const c of o.children) if (!isStudio(c)) own(c, see);
}

/** A second body of the model: `pairs` of its nodes with their twins. */
export function twinOf(root: T.Object3D) {
  const twins = new Map<T.Object3D, T.Object3D>();
  const make = (a: T.Object3D) => {
    const mesh = a as T.Mesh,
      skin = a as T.SkinnedMesh,
      // Only the meshes are marked: a film leaves out the Studio's lines and helpers, and shows this body.
      b = (a as T.Bone).isBone ? new T.Bone() : skin.isSkinnedMesh ? markStudio(new T.SkinnedMesh(mesh.geometry, mesh.material)) : mesh.isMesh ? markStudio(new T.Mesh(mesh.geometry, mesh.material)) : new T.Object3D();
    b.name = a.name;
    b.layers.mask = layersOf(a);
    b.frustumCulled = false;
    b.position.copy(a.position);
    b.quaternion.copy(a.quaternion);
    b.scale.copy(a.scale);
    if (mesh.morphTargetInfluences) {
      (b as T.Mesh).morphTargetInfluences = mesh.morphTargetInfluences.slice();
      (b as T.Mesh).morphTargetDictionary = mesh.morphTargetDictionary;
    }
    twins.set(a, b);
    for (const c of a.children) if (!isStudio(c)) b.add(make(c));
    return b;
  };
  const top = make(root),
    skeletons = new Map<T.Skeleton, T.Skeleton>();
  for (const [a, b] of twins) {
    const { isSkinnedMesh, skeleton: s, bindMode, bindMatrix } = a as T.SkinnedMesh;
    if (!isSkinnedMesh) continue;
    if (!skeletons.has(s)) skeletons.set(s, new T.Skeleton(s.bones.map((x) => (twins.get(x) ?? x) as T.Bone), s.boneInverses));
    (b as T.SkinnedMesh).bindMode = bindMode;
    (b as T.SkinnedMesh).bind(skeletons.get(s)!, bindMatrix);
  }
  return {
    top,
    pairs: [...twins],
    free() {
      top.removeFromParent();
      for (const s of skeletons.values()) s.dispose();
    },
  };
}

const follow = (tint: T.Material, of: T.Material) => void (tint.visible = of.visible && !isEdge(of));
/** One colour where the model does not hide it. The holes of its picture stay holes. */
function tinted(of: T.Material): T.Material {
  const m = of as T.MeshStandardMaterial;
  const holes = m.map && (m.alphaTest > 0 || m.transparent) ? m.map : null,
    c = new T.MeshLambertMaterial({
      name: "studio_then",
      color: tokenColour("--st-ink-then"),
      emissive: tokenColour("--st-ink-then"),
      emissiveIntensity: 0.45,
      map: holes,
      alphaTest: holes ? 0.4 : 0,
      side: m.side,
      transparent: true,
      opacity: 0.8,
      // Behind the model's own surface wherever the two are one.
      polygonOffset: true,
      polygonOffsetFactor: 4,
      polygonOffsetUnits: 60,
    });
  if (holes) {
    c.onBeforeCompile = (s) => void (s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D( map, vMapUv ).a;"));
    c.customProgramCacheKey = () => "studio_then_holes";
  }
  return c;
}

const isStage = (o: T.Object3D) => o.name.startsWith("arena:");

/** `paint`: what a mesh of the model is drawn with now (../rig.ts). */
export function studioGhost(scene: T.Scene, paint: (m: T.Mesh) => T.Mesh["material"]) {
  let body: (ReturnType<typeof twinOf> & { root: T.Object3D; now: Motion; then: Motion; time(): number | undefined; turned: { a: T.Object3D; b: T.Object3D; now: number; then: number }[]; faces: [T.Mesh, T.Mesh, [shape: number, at: number][]][]; tints: Map<T.Material, T.Material> }) | null = null,
    view: View = "off",
    alone = true,
    gap = 0;
  const right = new T.Vector3(),
    hidden: T.Object3D[] = [],
    to: number[] = [],
    at: number[] = [];

  /** Stand it on the stage: `parts` are what differs between the clip as it is `now` and as it was `then`, all else moves as
   *  the model does. `time`: seconds into the clip, or undefined while another one plays. */
  function show(root: T.Object3D, now: Motion, then: Motion, parts: readonly Part[], time: () => number | undefined) {
    clear();
    const twin = twinOf(root),
      names = new Set(parts.filter((p) => p.kind !== "shape").map((p) => p.name)),
      shapes = new Set(parts.filter((p) => p.kind === "shape").map((p) => p.name)),
      { nodes } = readingOf(root),
      turned = twin.pairs.flatMap(([a, b]) => (names.has(a.name) && nodes.get(a.name) === a ? [{ a, b, now: now.nodes.indexOf(a.name), then: then.nodes.indexOf(a.name) }] : []));
    let first = 0;
    const faces = then.faces.map((f) => ({ mesh: f.mesh, of: new Map(f.shapes.map((s) => [s, first++])) }));
    body = {
      ...twin,
      root,
      now,
      then,
      time,
      turned,
      faces: twin.pairs.flatMap(([a, b]): [T.Mesh, T.Mesh, [number, number][]][] => {
        const m = a as T.Mesh,
          of = faces.find((f) => f.mesh === a.name)?.of;
        return m.morphTargetInfluences ? [[m, b as T.Mesh, Object.entries(m.morphTargetDictionary ?? {}).flatMap(([s, i]): [number, number][] => (shapes.has(s) && of?.has(s) ? [[i, of.get(s)!]] : []))]] : [];
      }),
      tints: new Map(),
    };
    twin.top.matrixAutoUpdate = false;
    scene.add(twin.top);
    dress();
  }
  function clear() {
    if (!body) return;
    body.free();
    for (const m of body.tints.values()) m.dispose();
    body = null;
  }
  /** Its look for the view. */
  function dress() {
    if (!body) return;
    const { pairs, tints } = body,
      tint = (m: T.Material) => tints.get(m) ?? (tints.set(m, tinted(m)), tints.get(m)!);
    for (const [a, b] of pairs) {
      const { isMesh, material: m, castShadow, receiveShadow, renderOrder } = a as T.Mesh,
        twin = b as T.Mesh;
      if (!isMesh) continue;
      const over = view === "over";
      twin.material = !over ? m : Array.isArray(m) ? m.map(tint) : tint(m);
      twin.castShadow = !over && castShadow;
      twin.receiveShadow = !over && receiveShadow;
      twin.renderOrder = renderOrder + (over ? 1 : 0);
    }
  }
  /** Hide for this draw what is neither the model, the stage nor the Studio's: the effects of a skill cover both bodies. The
   *  lights stay, or every material would be made anew. `bare`: no stage is up, and the ground is a disc of the character's. */
  function hide(o: T.Object3D, bare: boolean) {
    for (const c of o.children) {
      if (!c.visible || c === body!.root || c === body!.top || (bare && c.userData.floor) || isStudio(c) || isStage(c)) continue;
      const { isMesh, isPoints, isLine, isSprite } = c as T.Mesh & T.Points & T.Line & T.Sprite;
      if (isMesh || isPoints || isLine || isSprite) (c.visible = false), hidden.push(c);
      else hide(c, bare);
    }
  }
  const seen = (o: T.Object3D | null) => {
    for (; o && o !== scene; o = o.parent) if (!o.visible) return false;
    return o === scene;
  };

  const hooks = renderHooks(scene);
  hooks.before("versions.draw", (_r, _s, camera) => {
    if (!body) return;
    const { root, top, pairs, turned, faces, now, then } = body,
      t = view === "off" ? undefined : body.time();
    top.visible = t !== undefined && seen(root);
    if (!top.visible) return;
    // A part that was put away since is away here too.
    if (view === "over") body.tints.forEach(follow);
    for (const [a, b] of pairs) {
      b.visible = a.visible;
      b.position.copy(a.position);
      b.quaternion.copy(a.quaternion);
      b.scale.copy(a.scale);
      if (!(b.matrixAutoUpdate = a.matrixAutoUpdate)) b.matrix.copy(a.matrix);
      if (view === "beside" && (a as T.Mesh).isMesh) (b as T.Mesh).material = paint(a as T.Mesh);
    }
    for (const { a, b, ...n } of turned) {
      nodeAt(then, n.then, t!, to);
      nodeAt(now, n.now, t!, at);
      // As far from the model's as the two clips are apart: held in place, the model is not where its clip has it.
      b.position.set(a.position.x + to[0] - at[0], a.position.y + to[1] - at[1], a.position.z + to[2] - at[2]);
      b.quaternion.fromArray(to, 3);
      b.scale.fromArray(to, 7);
      b.matrixAutoUpdate = true;
    }
    for (const [a, b, own] of faces) {
      for (let i = 0; i < a.morphTargetInfluences!.length; i++) b.morphTargetInfluences![i] = a.morphTargetInfluences![i];
      for (const [i, s] of own) b.morphTargetInfluences![i] = shapeAt(then, s, t!);
    }
    top.visible = true;
    top.matrixAutoUpdate = false;
    top.matrix.copy(root.matrixWorld);
    if (view === "beside") {
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize().multiplyScalar(-gap);
      top.matrix.elements[12] += right.x;
      top.matrix.elements[14] += right.z;
    }
    top.updateMatrixWorld(true);
    if (alone) hide(scene, !scene.children.some((c) => c.visible && isStage(c)));
  });
  hooks.after("versions.back", () => {
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  });

  return {
    show,
    clear,
    /** Over the model, beside it (`apart` metres to its left as the camera sees it) or not at all; the effects hidden. */
    look(as: View, apart: number, effectsHidden: boolean) {
      gap = apart;
      alone = effectsHidden;
      if (as !== view) (view = as), dress();
    },
    /** For tests: the second body stands on the stage in the last frame drawn, and how many of its nodes go their own way. */
    get shown() {
      return body?.top.visible ? { turned: body.turned.length, x: body.top.matrix.elements[12] - body.root.matrixWorld.elements[12], z: body.top.matrix.elements[14] - body.root.matrixWorld.elements[14] } : null;
    },
  };
}
