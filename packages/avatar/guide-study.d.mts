export type XYZ = [number, number, number];
export type Capsule = { a: XYZ; b: XYZ; radius: number };
export interface Guide {
  version: 1;
  kind: "hair" | "cloth" | "accessory";
  anchor: string;
  points: XYZ[];
  width: number;
  thickness: number;
  sides: number;
  segments: number;
  joints: number;
  axis: XYZ;
  twist: number;
  taper: number;
  seed: number;
  spring: boolean;
  knots?: number[];
  dynamics?: { stiffness: number; gravity: number; drag: number };
  obstacles: Capsule[];
}
export interface PartLevel {
  file?: Uint8Array<ArrayBuffer>;
  masks: Uint8Array[];
  report: {
    pass: boolean;
    faults: Record<string, number>;
    checkedBody: boolean;
    lod: number;
    vertices: number;
    triangles: number;
    drawCalls: number;
    geometryBytes: number;
    fileBytes: number;
    iou: number[];
    rating: "repair" | "review" | "candidate";
    sha256?: string;
  };
}
export interface PartStudy {
  source: string;
  guide: Guide;
  resolution: number;
  levels: PartLevel[];
  elapsedMs: number;
}
export function study(input: unknown): Promise<PartStudy>;
