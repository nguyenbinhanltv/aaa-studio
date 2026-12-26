// HU9 (docs/planning/humanoit.md): a model drawn flat, from one side, into a box of the page, with a picture of that side
// against it. Tỉ lệ has two such boxes (proportion.ts, where this comes from). They are drawn by the Studio's one
// renderer into the picture it has just drawn, so they go through the same post chain: no second WebGL context.
import * as T from "three";
import { characterRows, type Picture } from "./proportion-data";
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
  const pic: Picture = { frame: { top: 0, bottom: 1 }, aspect: img.width / img.height };
  const k = Math.min(1, 512 / Math.max(img.width, img.height)),
    c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  const rows = characterRows(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
  if (rows) pic.frame = { top: rows.top / c.height, bottom: rows.bottom / c.height };
  return { map, pic };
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
