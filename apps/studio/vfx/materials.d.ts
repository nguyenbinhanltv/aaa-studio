// The second virtual module of tools/vite-vfx-vendor.ts (Studio v2 V9): where the 66 material samples are served, and
// their catalogue as vendor/00gamedevs-materials/manifest.json lists it.
declare module "virtual:vfx-materials" {
  export const base: string;
  export const catalog: {
    id: string;
    kind: "shader" | "object";
    name: string;
    url: string;
    category?: string;
    origin?: string | null;
    animations?: string[];
    sourceEffect?: string;
    version?: string;
    sha256: string;
  }[];
}
