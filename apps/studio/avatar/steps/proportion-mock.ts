// Xưởng nhân vật, step 4 Tỉ lệ (round A5): the in-browser mock's share of the step (apps/studio/avatar/mock.ts). A
// character that has its assembly (step 4 or later) carries the sample parts of proportion-sample.ts; their models and
// three-view pictures are `mock:` addresses that apps/studio/avatar/steps/proportion.ts makes in the page. A patch of
// `proportion` or `threeView` is checked and stored as the kit's server does it (charakuru/server-early.mjs): the
// balance values become placements (toPlacements, then cleanPlacement for head, body and hair), the three-view settings
// are cleaned over the stored ones, and what is read back is fromPlacements of the stored placements.
import type { Early, EarlyPatch } from "../api";
import { cleanPlacement, cleanThreeView, fromPlacements, proportionOk, threeViewOf, toPlacements, type Placements, type ThreeView } from "./proportion-data";
import { SAMPLE_PLACEMENTS, SAMPLE_ROLES } from "./proportion-sample";

/** What a mock character keeps for the step: placements as in project.json, app.threeView. */
export interface MockProportion {
  placements: Placements;
  threeView: Partial<ThreeView> | null;
}
export const mockProportion = (): MockProportion => ({ placements: structuredClone(SAMPLE_PLACEMENTS), threeView: null });

/** The step's part of the early data (describeEarly): nothing until the assembly exists. */
export function proportionEarly(m: MockProportion, assembled: boolean): Pick<Early, "assembled" | "placements" | "proportion" | "threeViews" | "threeView"> {
  if (!assembled) return { assembled: [], placements: { head: null, body: null, hair: null }, proportion: null, threeViews: {}, threeView: threeViewOf(m.threeView) };
  return {
    assembled: SAMPLE_ROLES.map((role) => ({ role, path: `assets/mock/${role}.fbx`, url: `mock:${role}`, normalization: { scale: 1, offset: [0, 0, 0] }, orientation: null, resources: [] })),
    placements: { head: m.placements.head ?? null, body: m.placements.body ?? null, hair: m.placements.hair ?? null },
    proportion: fromPlacements(m.placements),
    threeViews: { front: { url: "mock:front" }, side: { url: "mock:side" }, back: { url: "mock:back" } },
    threeView: threeViewOf(m.threeView),
  };
}

/** Store a patch's proportion and three-view settings; an error message (the kit's bad_request) when it is refused. */
export function patchProportion(m: MockProportion, patch: EarlyPatch, assembled: boolean): string | null {
  if (patch.proportion !== undefined && !proportionOk(patch.proportion)) return "Giá trị tỉ lệ không hợp lệ.";
  if (patch.proportion !== undefined && !assembled) return "Chỉ chỉnh tỉ lệ được khi đã ghép đầu và thân.";
  let tv: ThreeView | undefined;
  try {
    if (patch.threeView !== undefined) tv = cleanThreeView(patch.threeView as Partial<ThreeView>, threeViewOf(m.threeView));
    if (patch.proportion !== undefined) {
      const next = toPlacements(patch.proportion as Parameters<typeof toPlacements>[0], m.placements);
      m.placements = { head: cleanPlacement(next.head), body: cleanPlacement(next.body), hair: cleanPlacement(next.hair) };
    }
  } catch (e) {
    return (e as Error).message;
  }
  if (tv) m.threeView = tv;
  return null;
}
