// The virtual module of tools/vite-vfx-vendor.ts: where the reference effects are served, and their catalogue.
declare module "virtual:vfx-vendor" {
  /** The folder of the packages: an effect's files are under `base + from + "/"`, the picture sheets under "thumbs/". */
  export const base: string;
  export const catalog: { from: "00gamedevs" | "eteru"; id: string; preset?: number; name: string; category: string; seconds: number; page: string; sha256: string }[];
  /** The effects cleared for the Studio scene ("Đặt vào cảnh"), empty without the reference library. */
  export const sceneOk: { ok: string[] };
}
