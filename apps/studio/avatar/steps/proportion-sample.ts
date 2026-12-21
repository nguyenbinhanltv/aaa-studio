// Xưởng nhân vật, step 4 Tỉ lệ (round A5): the sample character of the in-browser mock (apps/studio/avatar/mock.ts) and
// of the kit comparison (tests/avatar-proportion.mjs). Small and made in code, no file: a body in T-pose 1.45 m tall
// with two legs and a pelvis (the kit reads the inseam where geometry first reaches the middle) and arms out (it reads
// the shoulders under the widest slice), a head 0.30 m tall and its hair, each normalized as the kit's assembly leaves
// them (centred on their box), the placements the agent's rough fit would leave, and three-view pictures (front, side,
// back) on a transparent background. Only `three` is imported, so Node runs this file as it is.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

export type SampleRole = "body" | "head_neutral" | "hair";
export const SAMPLE_ROLES: readonly SampleRole[] = ["body", "head_neutral", "hair"];

/** A box from (x0, y0, z0) to (x1, y1, z1), cut every `cut` metres or less on each side, so its sides have points inside. */
function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, cut = 0.02) {
  const seg = (a: number, b: number) => Math.max(2, 2 * Math.ceil((b - a) / cut / 2));
  const g = new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, seg(x0, x1), seg(y0, y1), seg(z0, z1));
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return g;
}
/** The part's geometry in its own normalized space (centred; body 1.45 m, head 0.30 m, as the kit's normalizeAsset). */
export function sampleGeometry(role: SampleRole) {
  let parts: T.BufferGeometry[];
  if (role === "body") {
    parts = [
      box(-0.13, -0.725, -0.06, -0.03, -0.05, 0.06), // right leg
      box(0.03, -0.725, -0.06, 0.13, -0.05, 0.06), // left leg
      box(-0.15, -0.1, -0.08, 0.15, 0.06, 0.08), // pelvis
      box(-0.16, 0.06, -0.1, 0.16, 0.5, 0.1, 0.01), // chest
      box(-0.75, 0.42, -0.04, 0.75, 0.5, 0.04), // arms
      box(-0.05, 0.5, -0.05, 0.05, 0.725, 0.05), // neck
    ];
  } else if (role === "head_neutral") {
    parts = [new T.SphereGeometry(0.15, 24, 16)];
  } else {
    const cap = new T.SphereGeometry(0.162, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    parts = [cap.toNonIndexed(), box(-0.15, -0.3, -0.17, 0.15, 0.02, -0.1).toNonIndexed()];
    cap.dispose();
  }
  const g = mergeGeometries(parts.map((p) => p.deleteAttribute("uv").deleteAttribute("normal")))!;
  for (const p of parts) p.dispose();
  g.computeVertexNormals();
  return g;
}

/** What the materials request and the agent's rough fit leave (Blender metres): the body a little large, the head a
 *  little small and off its seat. The hair goes with the head. */
export const SAMPLE_PLACEMENTS = {
  body: { position: [0, 0, 0.7395] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: 1.02 },
  head: { position: [0.004, -0.006, 1.633] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: 0.97 },
  hair: { position: [0.004, -0.006, 1.633] as [number, number, number], rotation: [0, 0, 0] as [number, number, number], scale: 0.97 },
};

/** A three-view picture of the sample, RGBA on a transparent background: the character stands from row 12 to row 188
 *  of 200, the front and back in T-pose, the side narrow. */
export function samplePicture(view: "front" | "side" | "back") {
  const width = view === "side" ? 80 : 160,
    height = 200,
    data = new Uint8ClampedArray(width * height * 4);
  const tone = view === "back" ? 120 : 150;
  const fill = (x0: number, y0: number, x1: number, y1: number, v = tone) => {
    for (let y = Math.max(0, y0); y < Math.min(height, y1); y++)
      for (let x = Math.max(0, x0); x < Math.min(width, x1); x++) {
        const i = (y * width + x) * 4;
        data.set([v, v, v + 12, 255], i);
      }
  };
  const c = width / 2;
  if (view === "side") {
    fill(c - 9, 12, c + 9, 44, tone + 40); // head
    fill(c - 4, 44, c + 4, 52); // neck
    fill(c - 10, 52, c + 10, 112); // chest
    fill(c - 8, 112, c + 8, 188); // legs
  } else {
    fill(c - 13, 12, c + 13, 44, tone + 40);
    fill(c - 4, 44, c + 4, 52);
    fill(c - 70, 52, c + 70, 60); // arms
    fill(c - 18, 52, c + 18, 112);
    fill(c - 15, 112, c - 4, 188);
    fill(c + 4, 112, c + 15, 188);
  }
  return { width, height, data };
}
