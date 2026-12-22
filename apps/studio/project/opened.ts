import { when, t } from '../lang'

// When each project was last opened in this browser, for the cards of the project page. App-wide, not project content.
const KEY = 'aaa_projects_opened_v1'

export function lastOpened(): Record<string, number> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, number>) : {}
  } catch {
    return {}
  }
}
export function markOpened(id: string) {
  if (!id) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...lastOpened(), [id]: Date.now() }))
  } catch {
    // No storage or it is full: the card then says nothing about the last time.
  }
}

/** "hôm nay 14:05", "hôm qua 09:30" or "22/12/2026". */
export function whenOpened(ms: number, now = new Date()) {
  const d = new Date(ms)
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const ago = Math.round((day(now) - day(d)) / 86400000)
  const time = when(d, { hour: '2-digit', minute: '2-digit' })
  return ago === 0 ? t('today at {time}', { time }) : ago === 1 ? t('yesterday at {time}', { time }) : when(d, { year: 'numeric', month: 'numeric', day: 'numeric' })
}
