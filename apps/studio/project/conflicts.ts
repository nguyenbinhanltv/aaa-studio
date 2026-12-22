// U4.5: the question when two windows changed the same field of the project (rebase.ts). Everything else is joined
// already; here each remaining field shows what this window has and what the other one saved, and nothing is chosen
// beforehand: Lưu works once every field has an answer. Hủy or Esc stops the save and keeps the edits as they are.
import { button } from '../ui/button'
import { dialog } from '../ui/dialog'
import { h } from '../ui/dom'
import { toggleGroup } from '../ui/toggle'
import type { Choices, Conflict, Side } from './rebase'

const SIDES: [Side, string][] = [
  ['mine', 'Cửa sổ này'],
  ['theirs', 'Cửa sổ kia'],
]

export function askConflicts(conflicts: Conflict[]): Promise<Choices | null> {
  return new Promise((answer) => {
    const choices: Choices = {}
    let result: Choices | null = null
    const save = button({ attrs: { data: { keep: '' } }, disabled: true, onClick: () => ((result = choices), box.close()) }, 'Lưu')
    const cancel = button({ variant: 'outline', attrs: { data: { cancel: '' } }, onClick: () => box.close() }, 'Hủy')
    const rows = conflicts.map((c) => {
      const group = toggleGroup({
        label: c.label,
        type: 'single',
        variant: 'outline',
        items: SIDES.filter(([side]) => !c.only || side === c.only).map(([side, name]) => ({
          value: side,
          label: `${name}: ${c[side]}`,
          content: h('span', { class: 'flex min-w-0 flex-col gap-0.5 text-left' }, h('span', { class: 'text-xs' }, name), h('span', { class: 'text-sm font-semibold wrap-anywhere whitespace-normal' }, c[side])),
        })),
        onChange([side]) {
          if (side) choices[c.field] = side as Side
          else delete choices[c.field]
          save.disabled = conflicts.some((x) => !choices[x.field])
        },
      })
      group.root.classList.add('grid', 'w-full', c.only ? 'grid-cols-1' : 'grid-cols-2', 'gap-2')
      for (const b of group.root.children) b.classList.add('h-auto!', 'min-w-0', 'justify-start!', 'rounded-xl!', 'p-3!')
      return h('div', { class: 'flex flex-col gap-1.5', data: { conflict: c.field } }, h('p', { class: 'm-0 text-sm font-semibold text-fg wrap-anywhere' }, c.label), group.root)
    })
    const box = dialog({
      kind: 'alert',
      title: 'Hai cửa sổ cùng sửa một phần',
      description: 'Phần khác nhau đã được ghép lại. Với mỗi phần dưới đây, chọn bản được giữ.',
      name: 'project-conflicts',
      className: 'project-conflicts w-[min(560px,calc(100vw-32px))]',
      body: h('div', { class: 'flex max-h-[50vh] flex-col gap-4 overflow-auto p-0.5' }, rows),
      footer: [cancel, save],
      onClose: () => answer(result),
    })
    box.open()
  })
}
