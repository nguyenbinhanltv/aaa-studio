// The pictures of the Studio's screens: those of the front page, HIYUKI only, in both languages and both themes (its
// pipeline's capture.mjs makes them again). Nothing is copied: a build takes them from there (../front.mjs).
const files = Object.fromEntries(Object.entries(import.meta.glob<string>('@front/man-*.jpg', { query: '?url', import: 'default', eager: true })).map(([path, url]) => [path.split('/').pop(), url]))

/** The screens by the name a page calls them, and the name of their files. */
const SCREENS: Record<string, string> = { character: 'nhan-vat', workshop: 'xuong', animation: 'hoat-anh', timeline: 'khung', 'skill-vfx': 'ky-nang', 'vfx-library': 'vfx', 'sfx-library': 'sfx' }

export function shotOf(screen: string, lang: string, theme: 'light' | 'dark'): string {
  const file = files[`man-${SCREENS[screen]}-${lang === 'vi' ? 'vi' : 'en'}-${theme}.jpg`]
  if (!file) throw Error(`no picture of the screen "${screen}" (${lang}, ${theme}); there are ${Object.keys(SCREENS).join(', ')}`)
  return file
}
