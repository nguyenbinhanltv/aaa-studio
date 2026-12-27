// Studio v3 W2: what the model on stage is made of, read from the loaded objects themselves (never written by hand): its
// meshes, triangles and vertices as drawn, its skeletons and bones, its blendshapes, its materials and the textures they
// hold (by slot, with their size and an estimate of what they take on the GPU), and its LOD levels (three's T.LOD; a
// model with none draws one level at every distance). The Sổ nhân vật, Vật liệu and LOD tabs show it
// (./panel.ts, ./materials.ts); __studio.characters.model() hands it to tests.
// Only what is drawn counts: an object hidden by .visible, or a mesh on no layer (a rig that runs hidden to drive another
// body), is left out, and so is what the caller's `skip` names (a stand's floor disc).
// U0.1: what the Studio itself puts on a model (the Rig tab's overlays, its skeleton, socket and gaze helpers) carries
// userData.studio and is left out with all it holds; a body the Studio took off every layer, for an overlay in its place,
// carries userData.studioHidden and still counts. So a Rig mode never changes the numbers.
// HU5: each material has an id that is the same after a reload, made as the Shader tab makes its keys (../shaderkeys.ts), and
// its colours as in the file and as on the stage. A VRM's drawn edge is a copy of its material and has no row.
import { t } from "../lang";
import * as T from "three";
import { labelOf } from "../shaderkeys";

/** Mark an object (and so everything under it) as the Studio's own, not the model's (U0.1). */
export function markStudio<O extends T.Object3D>(o: O): O {
  o.userData.studio = true;
  return o;
}
/** The Studio's own object (markStudio), which the readers of a model, the rig and the GPU memory leave out. */
export const isStudio = (o: T.Object3D) => o.userData.studio === true;
/** What a model stands or sits on, on a stand of its own: the round floor, and the seat under one that sits. */
export const isGround = (o: T.Object3D) => o.userData.floor === true || (o as T.Mesh).geometry?.type === "CircleGeometry";
/** The layers a mesh is on by itself: the Studio takes a body off them all while it draws in its place. */
export const layersOf = (o: T.Object3D) => (o.userData.studioHidden === true ? 1 : o.layers.mask);
/** A mesh the model draws. */
const drawsMesh = (o: T.Object3D): o is T.Mesh => (o as T.Mesh).isMesh === true && layersOf(o) !== 0;
/** Every mesh of the item under `roots`, also one the item hides for now (another LOD level, a weapon put away): what is to
 *  look another way does so from the frame it shows. A root, or what stands right under it, is left out while it is hidden:
 *  that is another item, put away. */
export function meshesOf(roots: readonly T.Object3D[], skip: (o: T.Object3D) => boolean = () => false): T.Mesh[] {
  const out: T.Mesh[] = [];
  const visit = (o: T.Object3D, deep: number) => {
    if ((deep < 2 && !o.visible) || isStudio(o) || skip(o)) return;
    if (drawsMesh(o)) out.push(o);
    for (const c of o.children) visit(c, deep + 1);
  };
  for (const r of roots) visit(r, 0);
  return out;
}

/** The colours of a material the Studio fitted to its stage (./vrm.ts studioLook), as its file has them. */
export const fileColours = new WeakMap<T.Material, Record<string, T.Color>>();
/** How much of these the Studio draws (./vrm.ts studioLook says why). */
export const LOOK = 0.55;
/** How much of its file's main colours the Studio shows of a material: 1 for all. */
export const shareOf = (m: T.Material) => (fileColours.has(m) ? LOOK : 1);
/** A colour that is tried in the Shader tab (../shaderlab.ts), as it was on the stage before. */
export const triedColours = new WeakMap<T.Color, T.Color>();
/** A texture's slot (a row's `textures`) and the texture itself, for its small picture; no part of what the numbers say. */
export const pictureOf = new WeakMap<object, T.Texture>();

export interface TextureRow {
  /** The texture's name in its file, else the image's, else "Texture n". */
  name: string;
  width: number;
  height: number;
  /** The material slots it fills (map, normalMap, a shader's uniform), "slot · material" each. */
  slots: string[];
  colorSpace: string;
  /** What it takes on the GPU: 4 bytes a pixel, a third more with mipmaps (an estimate: a compressed format takes less). */
  bytes: number;
}
export interface ColourRow {
  /** Another one is tried on it in the Shader tab. */
  tried?: true;
  /** The property or the uniform: color, shadeColorFactor... */
  slot: string;
  /** #rrggbb, in the file and as it is drawn now. */
  file: string;
  stage: string;
}
export interface MaterialRow {
  /** "/<named objects above it>/<material>", "#2" from the second of a name on. */
  id: string;
  name: string;
  /** three's type: MeshStandardMaterial, ShaderMaterial, MToonMaterial... */
  type: string;
  /** Meshes drawn with it. */
  meshes: number;
  triangles: number;
  colours: ColourRow[];
  /** slot -> texture name. */
  textures: { slot: string; texture: string; width: number; height: number }[];
  transparent: boolean;
  doubleSided: boolean;
}
export interface LodLevel {
  /** From this camera distance on (m). */
  distance: number;
  triangles: number;
  meshes: number;
}
export interface ModelStats {
  /** The names of the roots read (the item's model). */
  roots: string[];
  meshes: number;
  triangles: number;
  vertices: number;
  /** Every bone of the skeletons drawn, each counted once. */
  bones: number;
  skeletons: { root: string; joints: number }[];
  morphs: number;
  materials: MaterialRow[];
  textures: TextureRow[];
  /** The textures' GPU bytes together. */
  textureBytes: number;
  /** One entry per T.LOD in the model; empty when it has none. */
  lods: { name: string; levels: LodLevel[] }[];
  /** The names of the meshes drawn, for tests (at most 60). */
  names: string[];
}

/** Triangles a mesh draws: its index or positions, inside its draw range, times its instances. */
export function trianglesOf(m: T.Mesh) {
  const g = m.geometry;
  const n = g.index ? g.index.count : (g.attributes.position?.count ?? 0);
  const drawn = Math.max(0, Math.min(n, g.drawRange.count) - Math.max(0, g.drawRange.start));
  const times = (m as T.InstancedMesh).isInstancedMesh ? (m as T.InstancedMesh).count : 1;
  return Math.floor(drawn / 3) * times;
}

/** The textures a material holds, by slot: its own properties (map, normalMap...) and a shader's uniforms. */
export function texturesOf(m: T.Material): [slot: string, t: T.Texture][] {
  const out: [string, T.Texture][] = [];
  for (const [k, v] of Object.entries(m)) if (v instanceof T.Texture) out.push([k, v]);
  const uniforms = (m as T.ShaderMaterial).uniforms;
  if (uniforms)
    for (const [k, u] of Object.entries(uniforms)) {
      const v = (u as { value?: unknown } | undefined)?.value;
      if (v instanceof T.Texture && !out.some(([, t]) => t === v)) out.push([k, v]);
    }
  return out;
}

/** What is drawn only when it is not black, or not at all: left out then. */
const MORE = ["emissive", "parametricRimColorFactor", "outlineColorFactor", "sheenColor"];
function coloursOf(m: T.Material): ColourRow[] {
  const of = m as unknown as Record<string, unknown>,
    own = fileColours.get(m),
    found: [string, T.Color][] = [];
  for (const slot of ["color", "shadeColorFactor", ...MORE]) {
    const c = of[slot];
    if (!(c instanceof T.Color) || (MORE.includes(slot) && !c.getHex()) || (slot === "outlineColorFactor" && of.outlineWidthMode === "none")) continue;
    found.push([slot, c]);
  }
  // A shader of its own: whatever colour it takes.
  if (!found.length) for (const [k, u] of Object.entries((m as T.ShaderMaterial).uniforms ?? {})) if (u?.value instanceof T.Color) found.push([k, u.value]);
  return found.map(([slot, c]) => {
    const before = triedColours.get(c);
    return { slot, file: "#" + (own?.[slot] ?? before ?? c).getHexString(), stage: "#" + c.getHexString(), ...(before && { tried: true as const }) };
  });
}
/** The copy of a material that draws its edge. */
export const isEdge = (m: T.Material) => (m as T.Material & { isOutline?: boolean }).isOutline === true;
/** The id of every material of the item under `roots`, hidden or not, in the order of the scene. An item put away beside it
 *  (as in meshesOf) does not count: which ones were opened before is no part of an id. */
export function idsOf(roots: T.Object3D[], skip: (o: T.Object3D) => boolean) {
  const ids = new Map<T.Material, string>(),
    count = new Map<string, number>();
  const visit = (o: T.Object3D, above: string, deep: number) => {
    if ((deep < 2 && !o.visible) || isStudio(o) || skip(o)) return;
    const here = o.name ? `${above}/${o.name}` : above;
    if ((o as T.Mesh).isMesh)
      for (const m of [(o as T.Mesh).material].flat()) {
        if (ids.has(m)) continue;
        const path = `${here}/${labelOf(m)}`,
          n = (count.get(path) ?? 0) + 1;
        count.set(path, n);
        ids.set(m, n > 1 ? `${path}#${n}` : path);
      }
    for (const c of o.children) visit(c, here, deep + 1);
  };
  for (const r of roots) visit(r, "", 0);
  return ids;
}

/** A texture's size in px, from its image (a bitmap, an element, a canvas, raw data or the first mip of a compressed one). */
function sizeOf(t: T.Texture) {
  const img = (t.image ?? (t as T.CompressedTexture).mipmaps?.[0]) as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | undefined;
  return { width: img?.videoWidth || img?.width || 0, height: img?.videoHeight || img?.height || 0 };
}
const mipmapped = (t: T.Texture) => t.generateMipmaps && t.minFilter !== T.NearestFilter && t.minFilter !== T.LinearFilter;

/** What `roots` draw now. */
export function readModel(roots: T.Object3D[], skip: (o: T.Object3D) => boolean = () => false): ModelStats {
  const out: ModelStats = { roots: roots.map((r) => r.name || r.type), meshes: 0, triangles: 0, vertices: 0, bones: 0, skeletons: [], morphs: 0, materials: [], textures: [], textureBytes: 0, lods: [], names: [] };
  const bones = new Set<T.Object3D>();
  const skeletons = new Set<T.Skeleton>();
  const materials = new Map<T.Material, MaterialRow>();
  const textures = new Map<T.Texture, TextureRow>();
  const ids = idsOf(roots, skip);
  const drawn = (o: T.Object3D) => o.visible && !isStudio(o) && !skip(o);

  function textureRow(tex: T.Texture) {
    let row = textures.get(tex);
    if (!row) {
      const { width, height } = sizeOf(tex);
      const src = (tex.image as { src?: string } | undefined)?.src;
      row = {
        name: tex.name || (src && !src.startsWith("data:") && !src.startsWith("blob:") ? decodeURIComponent(src.split("/").pop()!.split("?")[0]) : "") || `Texture ${textures.size + 1}`,
        width,
        height,
        slots: [],
        colorSpace: tex.colorSpace || t("none", "colour space"),
        bytes: Math.round(width * height * 4 * (mipmapped(tex) ? 4 / 3 : 1)),
      };
      textures.set(tex, row);
    }
    return row;
  }

  function visit(o: T.Object3D) {
    if (!drawn(o)) return;
    if ((o as T.LOD).isLOD) {
      const lod = o as T.LOD;
      out.lods.push({
        name: lod.name || "LOD",
        levels: lod.levels.map((l) => {
          let triangles = 0,
            meshes = 0;
          l.object.traverse((m) => {
            if (!drawsMesh(m) || isStudio(m) || skip(m)) return;
            meshes++;
            triangles += trianglesOf(m);
          });
          return { distance: l.distance, triangles, meshes };
        }),
      });
    }
    if (drawsMesh(o)) {
      const tris = trianglesOf(o);
      out.meshes++;
      out.triangles += tris;
      out.vertices += o.geometry.attributes.position?.count ?? 0;
      out.morphs += Object.keys(o.morphTargetDictionary ?? {}).length;
      if (out.names.length < 60) out.names.push(o.name);
      const s = (o as T.SkinnedMesh).isSkinnedMesh ? (o as T.SkinnedMesh).skeleton : null;
      if (s && !skeletons.has(s)) {
        skeletons.add(s);
        for (const b of s.bones) bones.add(b);
        out.skeletons.push({ root: s.bones[0]?.name ?? "", joints: s.bones.length });
      }
      for (const mat of [o.material].flat()) {
        if (isEdge(mat)) continue;
        let row = materials.get(mat);
        if (!row) {
          row = { id: ids.get(mat)!, name: mat.name || t("(no name)"), type: mat.type, meshes: 0, triangles: 0, colours: coloursOf(mat), textures: [], transparent: mat.transparent, doubleSided: mat.side === T.DoubleSide };
          for (const [slot, t] of texturesOf(mat)) {
            const tr = textureRow(t);
            tr.slots.push(`${slot} · ${row.name}`);
            const filled = { slot, texture: tr.name, width: tr.width, height: tr.height };
            pictureOf.set(filled, t);
            row.textures.push(filled);
          }
          materials.set(mat, row);
        }
        row.meshes++;
        // A mesh of several materials: its triangles go to the first (three draws groups, the split is not kept here).
        if (mat === [o.material].flat()[0]) row.triangles += tris;
      }
    }
    for (const c of o.children) visit(c);
  }
  for (const r of roots) visit(r);
  out.bones = bones.size;
  out.materials = [...materials.values()];
  out.textures = [...textures.values()];
  out.textureBytes = out.textures.reduce((n, t) => n + t.bytes, 0);
  return out;
}

/** The largest side of the model's textures, px. */
export const largestTexture = (m: ModelStats) => Math.max(0, ...m.textures.map((t) => Math.max(t.width, t.height)));
/** The level count a model draws: its T.LOD levels, else one. */
export const lodLevels = (m: ModelStats) => (m.lods.length ? Math.max(...m.lods.map((l) => l.levels.length)) : 1);
