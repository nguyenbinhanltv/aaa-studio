// Stable values shared by the material renderer and the private project format.
export const roles = ["skin", "cloth", "hair", "metal", "eye"] as const;
export const masks = ["material", "red", "iris"] as const;
export interface Look {
  version: 1;
  item: string;
  revision: string;
  material: string;
  role: typeof roles[number];
  mask: typeof masks[number];
  shade: number;
  gloss: number;
  rim: number;
  line: number;
  profile: number;
  back: number;
  u: number;
  v: number;
  radius: number;
  blink: number;
  gaze: number;
}
