// The grey figure on the stage (packages/animation/figure.ts): a person made in code, in the light of the clay
// (../characters/clay.ts) and in its own greys. It opens as a VRM does, so that whatever works on a character works on it.
import * as T from "three";
import { VRM } from "@pixiv/three-vrm";
import { figure } from "../../../packages/animation/figure";
import { matt } from "../characters/clay";
import { t } from "../lang";

export function greyFigure(): VRM {
  const { root, humanoid } = figure();
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const { color, side } = o.material as T.MeshStandardMaterial;
    o.material = matt(color, side);
    o.castShadow = true;
    o.frustumCulled = false;
  });
  return new VRM({ scene: root as T.Group, humanoid: humanoid!, meta: { metaVersion: "1", name: t("Grey figure"), authors: ["AAA Studio"], licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/" } });
}
