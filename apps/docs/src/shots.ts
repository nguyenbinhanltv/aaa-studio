// The pictures of the Studio's screens: those of the front page, HIYUKI only, in both languages and both themes
// (projects/studio-demo/pipelines/landing/capture.mjs makes them again). Nothing is copied: a build takes them from there.
const files = import.meta.glob<string>('../../../projects/studio-demo/landing/media/man-*.jpg', { query: '?url', import: 'default', eager: true })

/** The screens by the name a page calls them, and the name of their files. */
const SCREENS = { character: 'nhan-vat', workshop: 'xuong', animation: 'hoat-anh', timeline: 'khung', 'skill-vfx': 'ky-nang', 'vfx-library': 'vfx', 'sfx-library': 'sfx' }
export type Screen = keyof typeof SCREENS

export function shotOf(screen: string, lang: string, theme: 'light' | 'dark'): string {
  const name = SCREENS[screen as Screen]
  const file = name && files[`../../../projects/studio-demo/landing/media/man-${name}-${lang === 'vi' ? 'vi' : 'en'}-${theme}.jpg`]
  if (!file) throw Error(`no picture of the screen "${screen}" (${lang}, ${theme}); there are ${Object.keys(SCREENS).join(', ')}`)
  return file
}
