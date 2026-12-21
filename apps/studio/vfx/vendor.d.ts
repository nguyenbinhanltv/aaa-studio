// The virtual module of tools/vite-vfx-vendor.ts: where the reference effects are served, and their catalogue.
declare module "virtual:vfx-vendor" {
  export const base: string;
  export const catalog: { id: string; name: string; category: string; seconds: number; page: string; sha256: string }[];
}
