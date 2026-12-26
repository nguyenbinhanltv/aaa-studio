// HU9 (docs/planning/humanoit.md): a model drawn flat, from one side, into a box of the page, with a picture of that side
// against it. Tỉ lệ has two such boxes (proportion.ts, where this comes from), the approved picture over the model one
// (reference.ts). They are drawn by the Studio's one renderer into the picture it has just drawn, so they go through the
// same post chain: no second WebGL context.
import * as T from "three";
import { characterBox, characterRows, type Picture } from "./proportion-data";
import { samplePicture } from "./proportion-sample";

/** A picture of the character from one side: its texture and the rows the character takes (the kit reads them at 512 px at
 *  most). */
export async function loadPicture(url: string): Promise<{ map: T.Texture; pic: Picture }> {
  if (url.startsWith("mock:")) {
    const p = samplePicture(url.slice(5) as "front" | "side" | "back");
    const c = document.createElement("canvas");
    c.width = p.width;
    c.height = p.height;
    c.getContext("2d")!.putImageData(new ImageData(p.data, p.width, p.height), 0, 0);
    const rows = characterRows(p.data, p.width, p.height);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return { map, pic: { frame: rows ? { top: rows.top / p.height, bottom: rows.bottom / p.height } : { top: 0, bottom: 1 }, aspect: p.width / p.height } };
  }
  const map = await new T.TextureLoader().loadAsync(url);
  map.colorSpace = T.SRGBColorSpace;
  const img = map.image as HTMLImageElement;
  const { top, bottom } = characterIn(img);
  return { map, pic: { frame: { top, bottom }, aspect: img.width / img.height } };
}

/** The part of a picture that its character takes, as shares of the picture; all of it where none is found. */
export function characterIn(img: HTMLImageElement) {
  const { naturalWidth: w, naturalHeight: h } = img,
    k = Math.min(1, 512 / Math.max(w, h)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const b = characterBox(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  return b ? { top: b.top / c.height, bottom: b.bottom / c.height, left: b.left / c.width, right: b.right / c.width } : { top: 0, bottom: 1, left: 0, right: 1 };
}

/** How far a model reaches as it stands now, vertex by vertex, in metres from `at` and in its own axes (`turn`: how far it
 *  is turned from facing +Z). `body` is the part of a whole figure below its `head` bone's meshes: a mesh belongs to the
 *  head when most of it hangs on that bone or on one under it, as the hair does. Without `head` it is all of the model.
 *  What the Studio draws on a figure (userData.aid: its bones) does not count. For the moment one asks, not for a frame. */
export function reachOf(root: T.Object3D, at: T.Vector3, turn: number, head?: T.Object3D | null) {
  const all = new T.Box3(),
    body = new T.Box3(),
    one = new T.Box3(),
    v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  const under = new Set<T.Object3D>();
  head?.traverse((n) => void under.add(n));
  const walk = (n: T.Object3D) => {
    if (!n.visible || n.userData.aid) return;
    const m = n as T.SkinnedMesh;
    if (m.isMesh) {
      const { position, skinIndex, skinWeight } = m.geometry.attributes,
        index = m.geometry.index,
        seen = new Uint8Array(position.count);
      let count = 0,
        hung = 0;
      one.makeEmpty();
      for (let k = 0; k < (index?.count ?? position.count); k++) {
        const i = index ? index.getX(k) : k;
        if (seen[i]) continue;
        seen[i] = 1;
        count++;
        one.expandByPoint(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).sub(at).applyAxisAngle(up, -turn));
        if (!under.size) continue;
        if (!m.isSkinnedMesh) hung += under.has(m) ? 1 : 0;
        else for (let c = 0; c < 4; c++) if (under.has(m.skeleton.bones[skinIndex.getComponent(i, c)])) hung += skinWeight.getComponent(i, c);
      }
      all.union(one);
      if (hung * 2 <= count) body.union(one);
    }
    for (const c of n.children) walk(c);
  };
  walk(root);
  return all.isEmpty() ? null : { all, body: body.isEmpty() ? all : body };
}

/** A box of the page as shares of the canvas under it, read when sizes change, never per frame. */
export interface Share {
  x: number;
  y: number;
  w: number;
  h: number;
}
export function shareOf(box: Element, c: DOMRect): Share {
  const r = box.getBoundingClientRect();
  return { x: (r.left - c.left) / c.width, y: (r.top - c.top) / c.height, w: r.width / c.width, h: r.height / c.height };
}

const saved = { viewport: new T.Vector4(), scissor: new T.Vector4() };
/** Draws into boxes of the picture just drawn (a hook of ORDER.after, apps/studio/renderhooks.ts), in the target it was
 *  drawn into: `draw` is given a function that draws `scene` in one box, with the camera made for the box's shape. The
 *  renderer is left as it was found. */
export function drawFlat(renderer: T.WebGLRenderer, draw: (into: (s: Share, scene: T.Scene, camera: (aspect: number) => T.Camera) => void) => void) {
  const rt = renderer.getRenderTarget(),
    clear = renderer.autoClear;
  const size = rt ? { w: rt.width, h: rt.height } : renderer.getSize(new T.Vector2()).toArray();
  const W = Array.isArray(size) ? size[0] : size.w,
    H = Array.isArray(size) ? size[1] : size.h;
  if (rt) {
    saved.viewport.copy(rt.viewport);
    saved.scissor.copy(rt.scissor);
  }
  const test = rt ? rt.scissorTest : renderer.getScissorTest();
  try {
    renderer.autoClear = true;
    draw((s, scene, camera) => {
      const x = Math.round(s.x * W),
        w = Math.round(s.w * W),
        h = Math.round(s.h * H),
        y = Math.round((1 - s.y - s.h) * H);
      if (w < 2 || h < 2) return;
      const cam = camera(w / h);
      if (rt) {
        rt.viewport.set(x, y, w, h);
        rt.scissor.set(x, y, w, h);
        rt.scissorTest = true;
        renderer.setRenderTarget(rt);
      } else {
        renderer.setViewport(x, y, w, h);
        renderer.setScissor(x, y, w, h);
        renderer.setScissorTest(true);
      }
      renderer.render(scene, cam);
    });
  } finally {
    renderer.autoClear = clear;
    if (rt) {
      rt.viewport.copy(saved.viewport);
      rt.scissor.copy(saved.scissor);
      rt.scissorTest = test;
      renderer.setRenderTarget(rt);
    } else {
      renderer.setViewport(0, 0, W, H);
      renderer.setScissor(0, 0, W, H);
      renderer.setScissorTest(test);
    }
  }
}
