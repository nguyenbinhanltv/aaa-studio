import { t } from "../lang";
import { onlyLook } from "../project/shared";
import { fire } from "../ui/commands";
import { menuAt } from "../ui/menu";
import type { motionPassing } from "./give";
import { canMove, type Row } from "./given";

export function motionMenu({ cast, pass, onBar, comesWith, stands, noStand, nameOf }: {
  cast: { item: { id: string } };
  pass: ReturnType<typeof motionPassing>;
  onBar(id?: unknown): Row | undefined;
  comesWith(row: Row): string | undefined;
  stands(id: string): boolean;
  noStand(row: Row): string | undefined;
  nameOf(row: Row): string;
}) {
  /** A right click, or the menu key, on a row of the clip list. */
  return function menu(e: MouseEvent) {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-clip]"),
      r = b && onBar(b.dataset.clip),
      c = b && pass.clipOf(b.dataset.clip);
    if (!b || !c) return;
    e.preventDefault();
    const box = b.getBoundingClientRect(),
      by = (cmd: string) => () => void fire(cmd, c.name),
      look = onlyLook(),
      fixed = look ?? (r ? comesWith(r) : undefined),
      { item } = cast;
    menuAt(
      e.clientX || box.left + 8,
      e.clientY || box.bottom,
      [
        ...(r
          ? ([
              { id: "useAs", label: t("Use as the way to stand"), checked: stands(r.id), why: look ?? noStand(r), onSelect: by("clip.useAs") },
              { id: "up", label: t("Move up"), why: fixed, disabled: !canMove(item.id, r.id, -1), onSelect: by("clip.up") },
              { id: "down", label: t("Move down"), why: fixed, disabled: !canMove(item.id, r.id, 1), onSelect: by("clip.down") },
              "separator",
            ] as const)
          : []),
        { id: "give", label: t("Give to another character…"), why: pass.notGiven(c), onSelect: () => void fire("clip.give", { clip: c.name }) },
        { id: "saveFile", label: t("Save as a file"), why: pass.stays(c), onSelect: by("clip.saveFile") },
        ...(r && r.shelf !== "base" ? (["separator", { id: "takeOut", label: t("Take out"), why: fixed, destructive: true, onSelect: by("clip.takeOut") }] as const) : []),
      ],
      r ? nameOf(r) : pass.nameOf(c),
      b,
    );
  }
}
