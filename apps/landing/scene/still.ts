// The front page without motion: every chapter keeps one picture, drawn by the same worlds at the place where the story would
// rest, and put into the chapter as a plain picture. The canvas that drew them is given back afterwards.
import { LinearSRGBColorSpace, Vector4, WebGLRenderer } from 'three'
import { fit, stand, type Act } from './story'
import { slim, type Chapter } from './world'

const RATIO = 1.5
const number = (act: Act, name: string) => Number.parseFloat(act.section.style.getPropertyValue(name))

/** Draws them all; stops when `current` says that a newer call has taken over. `placed` hears of each picture. */
export async function stills(acts: readonly Act[], dark: boolean, current: () => boolean, placed: (act: Act) => void) {
  const renderer = new WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true })
  renderer.outputColorSpace = LinearSRGBColorSpace
  renderer.setClearColor(0, 0)
  const life = {},
    made: Chapter[] = [],
    ratio = Math.min(devicePixelRatio, RATIO)
  try {
    for (const act of acts) {
      // a chapter whose file does not come keeps its words alone
      const chapter = await act.load(renderer, slim(), life).catch(() => undefined)
      if (!current()) break
      if (!chapter) continue
      made.push(chapter)
      const fresh = document.createElement('canvas'),
        picture = act.section.querySelector<HTMLCanvasElement>('.picture') ?? fresh
      if (picture === fresh) {
        picture.className = 'picture'
        picture.setAttribute('aria-hidden', 'true')
        act.section.prepend(picture)
      }
      const { clientWidth, clientHeight } = picture
      renderer.setPixelRatio(ratio)
      renderer.setSize(clientWidth, clientHeight, false)
      const { width, height } = renderer.domElement,
        tall = clientWidth / clientHeight < 0.9,
        [k, down] = fit(act, clientWidth),
        [left, top, right, bottom] = stand(act.words).map((v) => v * ratio)
      renderer.setRenderTarget(null)
      renderer.clear()
      chapter.draw(number(act, '--rest') / number(act, '--len'), { width, height, ratio, tall, fit: [k, down * ratio], dark, low: slim(), time: 5, side: new Vector4(0, 0, -1, 0), box: [0, 0, width, height], lean: [0, 0], words: [left, top, right, bottom] })
      picture.width = width
      picture.height = height
      picture.getContext('2d')?.drawImage(renderer.domElement, 0, 0)
      placed(act)
      await new Promise((next) => setTimeout(next, 0))
    }
  } finally {
    for (const chapter of made) chapter.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
