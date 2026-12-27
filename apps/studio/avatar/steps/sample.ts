// Round A4: the sample data of the in-browser mock (apps/studio/avatar/mock.ts) for steps 1-3, made in the page, no
// file and no outside service: a source picture, the 8 images (head and body, front, left, right, back) and the three
// views drawn on a canvas, and the grey head and body meshes as small binary FBX 7.4 files, the format Tripo's models
// reach the workshop in (read by packages/avatar/models.mjs like a real one). `version` 2 and up is what the agent's
// redo gives back: other colours, a slightly different shape. Loaded only when the mock first needs it.
import { t } from "../../lang";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export interface Pic {
  url: string;
  width: number;
  height: number;
  id: string;
}
export interface Model {
  id: string;
  name: string;
  path: string;
  url: string;
  normalization: { scale: number; offset: number[] };
  orientation: null;
  resources: never[];
}

const HAIR = ["#4a5bd4", "#c0504d", "#3e8e5a", "#8a5cc2"];
const SKIN = "#f2d6c4",
  CLOTH = "#2f3a56",
  INK = "#1d1f24";

async function picture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, caption = ""): Promise<Pic> {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, w, h);
  g.lineWidth = 4;
  g.strokeStyle = INK;
  draw(g);
  g.fillStyle = "#6d7079";
  g.font = "600 18px system-ui, sans-serif";
  g.fillText(caption, 14, h - 16);
  const blob = await new Promise<Blob>((done) => c.toBlob((b) => done(b!), "image/png"));
  return { url: URL.createObjectURL(blob), width: w, height: h, id: "v_" + Math.random().toString(36).slice(2, 10) };
}
const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  g.beginPath();
  g.ellipse(x, y, r, r, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  g.stroke();
};
const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string) => {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  g.strokeRect(x, y, w, h);
};

/** A head seen from one side: the face, the hair, the eyes that side shows. */
function head(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, view: string, hair: string) {
  if (view === "back") return disc(g, cx, cy, r * 1.08, hair);
  disc(g, cx, cy, r, SKIN);
  g.beginPath();
  g.fillStyle = hair;
  const side = view === "left" ? -1 : view === "right" ? 1 : 0;
  g.ellipse(cx - side * r * 0.25, cy - r * 0.35, r * 1.08, r * 0.75, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.stroke();
  g.fillStyle = INK;
  const eyes = side ? [cx + side * r * 0.45] : [cx - r * 0.35, cx + r * 0.35];
  for (const x of eyes) g.fillRect(x - r * 0.07, cy - r * 0.05, r * 0.14, r * 0.22);
}
/** A T-pose body seen from one side (the arms show from the front and the back): with its head, or its neck alone. */
function body(g: CanvasRenderingContext2D, cx: number, top: number, s: number, view: string, hair: string, whole = true) {
  const side = view === "left" || view === "right";
  if (whole) head(g, cx, top + 60 * s, 52 * s, view, hair);
  else box(g, cx - 18 * s, top + 96 * s, 36 * s, 24 * s, SKIN);
  const tw = (side ? 70 : 120) * s;
  box(g, cx - tw / 2, top + 118 * s, tw, 210 * s, CLOTH);
  if (!side) {
    box(g, cx - tw / 2 - 170 * s, top + 130 * s, 170 * s, 34 * s, SKIN);
    box(g, cx + tw / 2, top + 130 * s, 170 * s, 34 * s, SKIN);
  }
  const lw = (side ? 46 : 40) * s;
  for (const x of side ? [cx - lw / 2] : [cx - tw / 2 + 6 * s, cx + tw / 2 - 6 * s - lw]) box(g, x, top + 328 * s, lw, 240 * s, SKIN);
  if (!whole) box(g, cx - tw / 2, top + 296 * s, tw, 32 * s, hair); // a belt: another take has another colour
}

const cache = new Map<string, Promise<unknown>>();
const once = <T>(key: string, make: () => Promise<T>) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as Promise<T>;
};

/** The source picture: the whole character, front. */
export const sourcePicture = () => once("source", () => picture(600, 800, (g) => body(g, 300, 70, 1, "front", HAIR[0]), t("Sample source picture")));

/** The 8 images and the three views, as the agent's images request (version 1) or a redo (2 and up) gives them. The 8 are as
 *  the agent's contract has them: no words, and the body without its head. */
export function sampleImages(version = 1) {
  return once("images" + version, async () => {
    const hair = HAIR[(version - 1) % HAIR.length];
    const views = ["front", "left", "right", "back"];
    const images: Record<string, Pic> = {};
    for (const v of views) images["head-" + v] = await picture(512, 512, (g) => head(g, 256, 270, 150, v, hair));
    for (const v of views) images["body-" + v] = await picture(512, 720, (g) => body(g, 256, 40, 1, v, hair, false));
    const threeViews: Record<string, { url: string }> = {};
    for (const [k, v, w] of [["front", "front", t("front view")], ["side", "right", t("right side")], ["back", "back", t("from behind")]]) threeViews[k] = { url: (await picture(480, 800, (g) => body(g, 240, 80, 0.85, v, hair), t("Three views · {w}", { w }))).url };
    return { images, threeViews };
  });
}

// ---- a binary FBX 7.4 of one mesh -------------------------------------------------------------------------------
type Prop = ["S", string] | ["L", number] | ["I", number] | ["d", ArrayLike<number>] | ["i", ArrayLike<number>];
interface FbxNode {
  name: string;
  props: Prop[];
  kids?: FbxNode[];
}
const enc = new TextEncoder();
function propBytes([t, v]: Prop): Uint8Array {
  if (t === "S") {
    const b = enc.encode(v);
    const out = new Uint8Array(5 + b.length);
    out[0] = 83;
    new DataView(out.buffer).setUint32(1, b.length, true);
    out.set(b, 5);
    return out;
  }
  if (t === "L" || t === "I") {
    const out = new Uint8Array(t === "L" ? 9 : 5);
    out[0] = t.charCodeAt(0);
    const dv = new DataView(out.buffer);
    if (t === "L") dv.setBigInt64(1, BigInt(v), true);
    else dv.setInt32(1, v, true);
    return out;
  }
  const size = t === "d" ? 8 : 4;
  const out = new Uint8Array(13 + v.length * size);
  out[0] = t.charCodeAt(0);
  const dv = new DataView(out.buffer);
  dv.setUint32(1, v.length, true);
  dv.setUint32(5, 0, true); // not compressed
  dv.setUint32(9, v.length * size, true);
  for (let i = 0; i < v.length; i++) t === "d" ? dv.setFloat64(13 + i * 8, v[i], true) : dv.setInt32(13 + i * 4, v[i], true);
  return out;
}
function writeNode(n: FbxNode, at: number): Uint8Array[] {
  const props = n.props.map(propBytes);
  const propLen = props.reduce((a, p) => a + p.length, 0);
  const name = enc.encode(n.name);
  const head = new Uint8Array(13 + name.length);
  const parts: Uint8Array[] = [head, ...props];
  let end = at + head.length + propLen;
  if (n.kids?.length) {
    for (const k of n.kids) {
      const kp = writeNode(k, end);
      parts.push(...kp);
      end += kp.reduce((a, p) => a + p.length, 0);
    }
    parts.push(new Uint8Array(13));
    end += 13;
  }
  const dv = new DataView(head.buffer);
  dv.setUint32(0, end, true);
  dv.setUint32(4, n.props.length, true);
  dv.setUint32(8, propLen, true);
  head[12] = name.length;
  head.set(name, 13);
  return parts;
}
/** One mesh as a binary FBX: positions in centimetres, Y up (the format's defaults), normals per polygon corner. */
function fbx(name: string, geo: T.BufferGeometry) {
  const pos = geo.getAttribute("position"),
    nor = geo.getAttribute("normal"),
    index = geo.getIndex()!;
  const vertices = Array.from(pos.array as ArrayLike<number>);
  const polygons: number[] = [],
    normals: number[] = [];
  for (let i = 0; i < index.count; i++) {
    const v = index.getX(i);
    polygons.push(i % 3 === 2 ? ~v : v);
    normals.push(nor.getX(v), nor.getY(v), nor.getZ(v));
  }
  const nodes: FbxNode[] = [
    {
      name: "Objects",
      props: [],
      kids: [
        {
          name: "Geometry",
          props: [["L", 1001], ["S", name + "\0\x01Geometry"], ["S", "Mesh"]],
          kids: [
            { name: "Vertices", props: [["d", vertices]] },
            { name: "PolygonVertexIndex", props: [["i", polygons]] },
            {
              name: "LayerElementNormal",
              props: [["I", 0]],
              kids: [
                { name: "MappingInformationType", props: [["S", "ByPolygonVertex"]] },
                { name: "ReferenceInformationType", props: [["S", "Direct"]] },
                { name: "Normals", props: [["d", normals]] },
              ],
            },
          ],
        },
        { name: "Model", props: [["L", 1002], ["S", name + "\0\x01Model"], ["S", "Mesh"]] },
      ],
    },
    {
      name: "Connections",
      props: [],
      kids: [
        { name: "C", props: [["S", "OO"], ["L", 1002], ["L", 0]] },
        { name: "C", props: [["S", "OO"], ["L", 1001], ["L", 1002]] },
      ],
    },
  ];
  const header = new Uint8Array(27);
  header.set(enc.encode("Kaydara FBX Binary  "), 0);
  header.set([0, 0x1a, 0], 20);
  new DataView(header.buffer).setUint32(23, 7400, true);
  const parts: Uint8Array[] = [header];
  let at = header.length;
  for (const n of nodes) {
    const p = writeNode(n, at);
    parts.push(...p);
    at += p.reduce((a, b) => a + b.length, 0);
  }
  parts.push(new Uint8Array(13 + 200)); // the end of the top level, then the footer's room
  return new Blob(parts as BlobPart[], { type: "application/octet-stream" });
}

const part = (geo: T.BufferGeometry, x: number, y: number, z: number, rz = 0) => {
  geo.rotateZ(rz);
  geo.translate(x, y, z);
  return geo;
};
/** The grey head (a face with a nose and ears) or the T-pose body, in centimetres, standing on y = 0. */
function shape(which: "head" | "body", version: number) {
  const k = 1 + (version - 1) * 0.08;
  const geos =
    which === "head"
      ? [
          part(new T.SphereGeometry(12 * k, 32, 24), 0, 13, 0),
          // The nose points forward (+z): the cone's tip is +y, turned to +z.
          new T.ConeGeometry(1.6, 4, 12).rotateX(Math.PI / 2).translate(0, 13, 13 * k),
          part(new T.SphereGeometry(2.6, 12, 8), -12 * k, 13, 0),
          part(new T.SphereGeometry(2.6, 12, 8), 12 * k, 13, 0),
        ]
      : [
          part(new T.CapsuleGeometry(14, 34, 8, 20), 0, 100, 0),
          part(new T.CapsuleGeometry(4.5 * k, 50, 6, 12), -44, 124, 0, Math.PI / 2),
          part(new T.CapsuleGeometry(4.5 * k, 50, 6, 12), 44, 124, 0, Math.PI / 2),
          part(new T.CapsuleGeometry(7, 62, 6, 14), -8.5, 38, 0),
          part(new T.CapsuleGeometry(7, 62, 6, 14), 8.5, 38, 0),
          part(new T.CylinderGeometry(5, 6, 10, 14), 0, 138, 0),
        ];
  const merged = mergeGeometries(geos)!;
  for (const g of geos) g.dispose();
  return merged;
}

/** A head or body mesh as the models request registers it (a production candidate). */
export function sampleModel(which: "head" | "body", version = 1) {
  return once(`${which}${version}`, async (): Promise<Model> => {
    const geo = shape(which, version);
    const file = fbx(which, geo);
    geo.dispose();
    const id = `${which}-${version}`;
    return { id, name: `${which === "head" ? t("Head") : t("Body")} ${version}`, path: `documents/production/${which}/${id}.fbx`, url: URL.createObjectURL(file), normalization: { scale: 1, offset: [0, 0, 0] }, orientation: null, resources: [] };
  });
}
