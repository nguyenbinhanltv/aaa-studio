// The chapters in moulded plastic. They share the parts, the materials and the pictures in between.
import type { Mesh, WebGLRenderer } from 'three'
import type { Chapter } from '../world'
import { AXES, drawBody, LINES } from './body'
import { drawBox, THINGS } from './box'
import { BOXED, PARTS, shapeOf } from './fighter'
import { rod, type Shape } from './solids'
import { bag, Table, type Piece } from './table'
import { Wake } from './wake'

export function plastic(renderer: WebGLRenderer, low: boolean): { body: Chapter; facts: Chapter } {
  let table: Table | undefined,
    man: Piece | undefined,
    lines: Piece | undefined,
    wake: Wake | undefined,
    things: Piece | undefined,
    laid: Piece | undefined,
    red: ReturnType<Table['clear']> = []
  const shapes: Shape[] = []
  const usual = [0, 1, 2, 3, 4, 5, 6]
  const common = [
    () => {
      table = new Table(renderer, low)
    },
    ...usual.map((k) => () => table!.ready(table!.usual(k), false)),
    () => table!.ink(),
    ...PARTS.map((part) => () => void shapes.push(shapeOf(part, low))),
    () => {
      man = table!.piece(bag(shapes))
    },
    ...usual.map((k) => () => table!.ready(table!.usual(k), true)),
    () => table!.ready(man!.mesh, true),
  ]
  const own = [
    () => {
      wake = new Wake()
      red = table!.clear(wake.geometry)
    },
    () => table!.ready(red[0], false),
    () => {
      const line = rod([0, 0, 0], [0, 1, 0], 1, 1, 6, 3),
        head = rod([0, 0, 0], [0, 0.05, 0], 0.0125, 0.001, 10, 3)
      lines = table!.piece(bag(Array.from({ length: LINES }, (_, i) => (i < AXES.length ? line : head))), false)
    },
    () => table!.ready(red[0], true),
  ]
  const boxed: Shape[] = []
  const box = [
    ...THINGS.map((make) => () => void boxed.push(make(shapes, low))),
    () => {
      things = table!.piece(bag(boxed))
    },
    () => {
      laid = table!.piece(table!.some(man!, BOXED))
    },
  ]
  const warm = (steps: (() => void)[]) => {
    const next = common.shift() ?? steps.shift()
    next?.()
    return !common.length && !steps.length
  }
  /** What is on the table in this picture. */
  const show = (...list: (Piece | Mesh | undefined)[]) => {
    for (const p of [man, lines, things, laid]) if (p) p.mesh.visible = list.includes(p)
    for (const r of red) r.visible = list.includes(r)
  }
  const dispose = () => {
    table?.dispose()
    table = undefined
  }
  return {
    body: {
      warm: () => warm(own),
      draw(t, view) {
        while (!warm(own));
        show(man, lines, ...red)
        drawBody(table!, t, view, { man: man!, lines: lines!, wake: wake!, red })
      },
      dispose,
    },
    facts: {
      warm: () => warm(box),
      draw(t, view) {
        while (!warm(box));
        show(man, things, laid)
        drawBox(table!, t, view, { man: man!, things: things!, laid: laid! })
      },
      dispose,
    },
  }
}
