// The menu for one spot of the picture (docs/planning/humanoit.md, HU21): a press of the right button that does not turn the
// view, or Shift+F10 for the middle of the picture, names the material, the mesh and the bone there and leads to what acts on
// them. What lies there is worked out once, as the menu opens (../pick.ts, as for the ring of a note): nothing follows the
// pointer. Not on a page over the stage, in an effect's room, in the Training room or in the Character workshop.
import type { Camera as Eye, Mesh } from "three";
import { t } from "../lang";
import { labelOf } from "../shaderkeys";
import { picker, type Hit } from "../pick";
import type { ShellHost } from "../project/host";
import { renderHooks } from "../renderhooks";
import { commands } from "../ui/commands";
import { menuAt, type MenuEntry } from "../ui/menu";
import { reveal } from "../ui/reveal";
import { itemParts } from "./lab";
import type { Camera, HiddenParts, Rig } from "./parts";

/** What lies under a point of the picture as it was last drawn; null before the first frame, and where the item is not what
 *  shows (`elsewhere`). */
export function lookUnder(o: { host: Pick<ShellHost, "scene" | "hero" | "enemy">; cast: Parameters<typeof itemParts>[0]; elsewhere(): boolean }) {
  let eye: Eye | null = null;
  // The camera of the last picture.
  renderHooks(o.host.scene).after("pick.eye", (_r, _scene, camera) => void (eye = camera));
  return Object.assign(() => (eye && !o.elsewhere() ? picker(itemParts(o.cast, o.host), eye.clone()) : null), { elsewhere: o.elsewhere });
}

/** So many shapes of the face are named for a spot, and by so much at least they move it (metres). */
const SHAPES = 3,
  MOVES = 0.0005;
/** The shapes that move a spot most: how far each takes it when it is all on. */
function shapesAt({ mesh, corners, share }: Hit): string[] {
  const all = mesh.geometry.morphAttributes.position,
    { position } = mesh.geometry.attributes,
    own = mesh.geometry.morphTargetsRelative ? 0 : 1,
    size = mesh.getWorldScale(mesh.position.clone()).x;
  if (!all || !mesh.morphTargetDictionary) return [];
  return Object.entries(mesh.morphTargetDictionary)
    .flatMap(([name, i]) => {
      const by = [0, 0, 0];
      corners.forEach((v, c) => {
        for (const k of [0, 1, 2]) by[k] += (all[i].getComponent(v, k) - own * position.getComponent(v, k)) * share[c];
      });
      const far = Math.hypot(...by) * Math.abs(size);
      return far > MOVES ? [{ name, far }] : [];
    })
    .sort((a, b) => b.far - a.far)
    .slice(0, SHAPES)
    .map((x) => x.name);
}

export function pickMenu(o: {
  canvas: HTMLCanvasElement;
  under: ReturnType<typeof lookUnder>;
  cam: Pick<Camera, "close" | "away" | "onPick">;
  rig: Pick<Rig, "unseen" | "show">;
  parts: Pick<HiddenParts, "idOf" | "count">;
  /** The focus goes here when the menu is left, unless it was on something else. */
  picture: HTMLElement;
}) {
  const { canvas, cam } = o;
  /** The picture in the page's px: whole in the canvas, in its middle. */
  const box = () => {
    const r = canvas.getBoundingClientRect(),
      scale = Math.min(r.width / canvas.width, r.height / canvas.height),
      [width, height] = [canvas.width * scale, canvas.height * scale];
    return { left: r.left + (r.width - width) / 2, top: r.top + (r.height - height) / 2, width, height };
  };
  const run = (id: string, args?: unknown) => () => void commands.run(id, args);
  /** Why a command is off now. */
  const whyNot = (id: string) => {
    const c = commands.all().find((x) => x.id === id);
    return !c?.enabled || c.enabled() ? undefined : c.why?.();
  };
  /** The card of a material in its tab. */
  const card = (id: string) => async () => {
    await commands.run("ui.show", "tab:materials");
    void reveal(() => document.querySelector<HTMLElement>(`#studio [data-pane="materials"] [data-material-id="${CSS.escape(id)}"]`));
  };
  const nameOf = (mesh: Mesh) => mesh.name || t("a mesh without a name");
  function entries(hits: Hit[], spot: { x: number; y: number }): MenuEntry[] {
    const [hit, ...behind] = hits,
      note: MenuEntry = { label: hit ? t("Write a note about this…") : t("Write a note here…"), id: "note", why: whyNot("notes.open"), onSelect: run("notes.open", spot) },
      whole: MenuEntry[] = o.parts.count.peek() ? [{ label: t("Show every part of the model again"), id: "all", onSelect: run("parts.all") }] : [];
    if (!hit) return [{ heading: t("Nothing of the item is here") }, ...whole, note];
    const id = o.parts.idOf(hit.material),
      name = labelOf(hit.material),
      // Closer by about half each time, never so near that the spot is not to be made out.
      far = Math.min(0.9, Math.max(0.25, cam.away * 0.45));
    return [
      { heading: `${name} · ${nameOf(hit.mesh)}` },
      ...(id ? [{ label: t("Material: {name}", { name }), id: "material", onSelect: card(id) }] : []),
      ...(hit.bone
        ? [{ label: t("Weights of the bone {bone}", { bone: hit.bone }), id: "bone", why: o.rig.unseen("weight") || undefined, onSelect: async () => (await commands.run("ui.show", "tab:rig"), void o.rig.show("weight", hit.bone)) }]
        : []),
      ...shapesAt(hit).map((shape) => ({ label: t("Blendshape: {shape}", { shape }), id: "shape", onSelect: run("ui.show", `row:rig:${hit.mesh.name}|${shape}`) })),
      { label: t("Come close"), id: "close", onSelect: () => cam.close({ point: hit.point, far }) },
      ...(id ? [{ label: t("Hide {name}", { name }), id: "hide", onSelect: run("parts.toggle", id) }] : []),
      ...whole,
      // Hair is hit where its picture is clear, too: what is behind it is one press away.
      ...behind.flatMap((b) => {
        const of = o.parts.idOf(b.material);
        return of ? [{ label: t("Behind it: {name}", { name: labelOf(b.material) }), id: "behind", onSelect: card(of) }] : [];
      }),
      "separator",
      note,
    ];
  }
  let open: { close(): void } | null = null;
  /** `at`: in the page's px; without it the middle of the picture. */
  function show(at?: { x: number; y: number }) {
    const under = o.under();
    if (!under) return false;
    const b = box(),
      { x, y } = at ?? { x: b.left + b.width / 2, y: b.top + b.height / 2 },
      spot = { x: (x - b.left) / b.width, y: (y - b.top) / b.height },
      on = document.activeElement as HTMLElement | null;
    open?.close();
    open = menuAt(x, y, entries(under.at(spot.x * 2 - 1, 1 - spot.y * 2), spot), t("What is at this spot"), on && on !== document.body && on !== canvas ? on : o.picture);
    return true;
  }
  const away = () => (!o.picture.checkVisibility() ? t("the stage does not show here") : o.under.elsewhere() ? t("the item is not what shows here") : "");
  commands.add({
    id: "pick.menu",
    title: t("What is at the middle of the picture"),
    group: t("Navigation"),
    also: t("material, bone, blendshape, right click"),
    keys: ["Shift+F10"],
    scope: "viewport",
    enabled: () => !away(),
    why: () => away() || undefined,
    run: (at) => show(at as { x: number; y: number } | undefined),
  });
  cam.onPick((x, y) => void (away() || commands.run("pick.menu", { x, y })));
}
