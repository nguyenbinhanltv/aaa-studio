// U4.5: what a page does once its project is open on its view, the same in the packaged Studio (apps/studio/mount/startup.ts)
// and the data-only editor (editor.ts): from now on another view is unsaved work (Đóng dự án asks, session.ts
// trackPlace), what another window saves is told at once, and what an earlier page of this browser left unsaved is said.
import { commands } from '../ui/commands'
import type { toast } from '../toast'
import { projectErrorWords } from './errors'
import { followWindows, leftPlace, trackPlace, type Place } from './session'

export function followProject(o: {
  place: Place
  /** Back to a view another page left (leftPlace). */
  restore(view: unknown): unknown
  /** Stop with the project. */
  own(cleanup: () => void): void
  toast: typeof toast
  /** The tools whose unsaved data an earlier page left in this browser, by name (session.ts openTools). */
  kept?: string[]
  /** The page opened on the project's own view, not on one its address asked for: the view left behind is offered. */
  bare?: boolean
}) {
  const open = { label: 'Mở Dự án', run: () => void commands.run('project.edit') }
  o.own(trackPlace(o.place))
  // One message at a time: the next save's takes the place of the last one's.
  let close = () => {}
  o.own(
    followWindows((news) => {
      close()
      close =
        'error' in news
          ? o.toast(`Dự án vừa được lưu ở cửa sổ khác nhưng chưa đọc được bản mới. ${projectErrorWords(news.error)}`, { error: true, action: open })
          : o.toast(
              `Dự án vừa được lưu ở cửa sổ khác: ${news.changed.join(', ')}. ` +
                (news.clash.length ? `Trùng với phần bạn chưa lưu: ${news.clash.join(', ')}; lúc lưu Studio sẽ hỏi giữ bản nào.` : 'Cửa sổ này đã nạp bản mới.'),
            )
    }),
  )
  if (o.kept?.length) o.toast(`Chưa lưu vào dự án: ${o.kept.join(', ')}. Bản của lần trước vẫn còn ở đây.`, { action: open })
  const left = o.bare ? leftPlace() : undefined
  if (left) o.toast(`Lần trước bạn rời dự án khi chưa lưu, ở ${left.name}.`, { action: { label: 'Về chỗ đó', run: () => void o.restore(left.view) } })
}
