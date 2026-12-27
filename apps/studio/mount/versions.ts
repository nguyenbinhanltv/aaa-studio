// The kept versions of a clip (apps/studio/versions/panel.ts) on the character and the bar of the Studio.
import type { ShellHost } from "../project/host";
import { studioVersions } from "../versions/panel";
import type { Cast } from "./cast";
import type { ClipBar } from "./clipbar";
import { heldBar } from "./lab";
import type { Panes } from "./panes";
import type { Camera } from "./parts";
import type { playback } from "./playback";
import type * as T from "three";

export const clipVersions = (o: { panes: Panes; host: Pick<ShellHost, "scene">; cast: Pick<Cast, "item">; cam: Pick<Camera, "beside">; playback: ReturnType<typeof playback>; hush(on: boolean): void; skins(): T.SkinnedMesh[]; paint(m: T.Mesh): T.Mesh["material"]; bar: Pick<ClipBar, "insp" | "tl">; noted(): void }) => {
  const { insp, tl } = o.bar,
    measured = o.playback;
  return studioVersions(o.panes.lab("versions"), {
    scene: o.host.scene,
    item: () => o.cast.item.id,
    subject: () => measured.current(),
    ...heldBar(measured, () => tl, o.hush),
    skins: o.skins,
    paint: o.paint,
    loose: measured.loose,
    clip: () => tl.current ?? null,
    borrowed: () => measured.borrowed(),
    time: () => {
      const n = tl.at();
      return n.name === tl.clip ? n.t : undefined;
    },
    open: insp.open,
    fit: insp.fit,
    beside: o.cam.beside,
    noted: o.noted,
    shown: o.panes.shown("versions"),
  });
};
