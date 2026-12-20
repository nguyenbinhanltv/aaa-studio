// Studio v3 N1: the cyclorama. A seamless sweep drawn as the scene's background, so it stands behind every subject at
// any distance and reads the same at the four corners of the viewport whatever the camera does. One texture per mode,
// painted once: switching modes swaps the texture and links no shader program.
import * as T from "three";
import { BACKDROP, type StageMode } from "./palette";

function sweep({ top, mid, bottom }: { top: string; mid: string; bottom: string }) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 512;
  const g = c.getContext("2d")!,
    grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, top);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, bottom);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 512);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function backdrop(): Record<StageMode, T.Texture> {
  return { light: sweep(BACKDROP.light), dark: sweep(BACKDROP.dark) };
}
