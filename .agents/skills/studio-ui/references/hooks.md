# Hooks: what tests and agents hold on to

The full list, with the `__studio` contract and how to change it, is `docs/development/studio-hooks.md`. Read it before you rename
or remove anything a test could select. This page is the short version for building new interface.

## Give every new piece these

| You add | It carries |
|---|---|
| A button | `button({ cmd: "<command id>" })` from `apps/studio/ui/button.ts`, so it has `data-cmd`; no `onclick` of its own. A bare icon button also gets `label` (its accessible name) and a `title`. |
| A key | `keys: ["R"]` on its command, with a `scope`; never a `keydown` listener of your own (`apps/studio/ui/keymap.ts` is the one listener). |
| A tab | a name in the workspace's contract (`apps/studio/workspaces.ts`) and a pane: the shell gives it `data-ui="tab:<name>"` or `dock:<name>` and `section[data-pane]`. |
| A part of the browser | `sh.section(el, "<part>")`, which sets `data-part`, and the part in each contract that shows it. |
| A list row | `data-<thing>="<id>"` with a stable id (`data-item`, `data-clip`, `data-fx`, `data-sfx`), not the words it shows. |
| A table | `dataTable({ id })` (`apps/studio/ui/table.ts`): `data-table="<id>"`, sortable headers with `data-col`. |
| A part a test looks for, with none of the above | `data: { hook: "<name>" }` (`hook` on a kit field or an empty state), and its name in the table under "Named parts" of `docs/development/studio-hooks.md`. |
| A dialog | `dialog({ name: "<name>" })`: `data-dialog="<name>"`, and its name in the table under "Dialogs" there. |
| A state a test reads | a member of `__studio` (add it to `apps/studio/api.ts` or the v1 members in `apps/studio/mount/handle.ts`) rather than a class to scrape. |

## Do not hold on to

- Classes (`.st-*`, `.sh-*`, `.ui-*`): styling, renamed freely. `tools/test/studio-hooks.mjs` fails on a test that looks for one.
- Words on screen: they follow the glossary and get re-worded (tests match `data-*`, not text; a document quoting a label
  changes in the same commit as the label).
- Element order, nth-child, generated ids (`ui-tabs-3-t0`).

## The removed ones

Studio v3 F2 removed the first Studio's drawer and Lab attributes, the inspector's old class, `__studio.safe` and the old
`ui` ids (`tab:Lab` is `panel:dock`, `tab:Cảnh` is `panel:scene`, `dock:Rig` is `tab:rig`). Do not bring them back;
`grep -rnE "data-tab([^l]|$)|data-lab|st-body|__studio\.safe" apps packages projects tests tools` stays at 0 lines.
