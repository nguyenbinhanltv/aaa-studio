// The pictures of the Studio's screens, apps/docs/media: HIYUKI only, in both languages and both themes. The script of
// Studio Demo takes them again (projects/studio-demo/pipelines/docs-screens/capture.mjs).
const files = import.meta.glob<string>('../media/man-*.jpg', { query: '?url', import: 'default', eager: true })

/** The screens by the name a page calls them, and the name of their files. */
const SCREENS: Record<string, string> = { character: 'nhan-vat', workshop: 'xuong', animation: 'hoat-anh', timeline: 'khung', 'skill-vfx': 'ky-nang', 'vfx-library': 'vfx', 'sfx-library': 'sfx' }

export function shotOf(screen: string, lang: string, theme: 'light' | 'dark'): string {
  const file = files[`../media/man-${SCREENS[screen]}-${lang === 'vi' ? 'vi' : 'en'}-${theme}.jpg`]
  if (!file) throw Error(`no picture of the screen "${screen}" (${lang}, ${theme}); there are ${Object.keys(SCREENS).join(', ')}`)
  return file
}
