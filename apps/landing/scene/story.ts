// The eight chapters in their order, and the world each is drawn in. Ink comes with the scene, plastic and paper are fetched
// after it; a world that draws more than one chapter is built once a life of the canvas.
import type { WebGLRenderer } from 'three'
import { ink } from './ink/chapters'
import { reach, type Chapter } from './world'

export interface Act {
  section: HTMLElement
  words: HTMLElement
  /** It goes on in the picture of the chapter before: only the words are cut. */
  joined: boolean
  /** What a tall composition fills: from where to where, in parts of its height (world.ts, reach). */
  filled: readonly [number, number]
  /** Fetches the chapter and builds its world. `life` stands for one WebGL context. */
  load(renderer: WebGLRenderer, low: boolean, life: object): Promise<Chapter>
}

function once<T>(make: (renderer: WebGLRenderer, low: boolean) => T | Promise<T>) {
  const made = new WeakMap<object, T | Promise<T>>()
  return (renderer: WebGLRenderer, low: boolean, life: object) => {
    let world = made.get(life)
    if (!world) made.set(life, (world = make(renderer, low)))
    return world
  }
}
const drawn = once(ink)
const moulded = once(async (renderer, low) => (await import('./plastic/chapters')).plastic(renderer, low))

const WORLDS: Record<string, Act['load']> = {
  top: async (...a) => (await drawn(...a)).top,
  strike: async (...a) => (await drawn(...a)).strike,
  body: async (...a) => (await moulded(...a)).body,
  time: async (renderer) => (await import('./paper/time')).time(renderer),
  hit: async (...a) => (await drawn(...a)).hit,
  agents: async (...a) => (await drawn(...a)).agents,
  facts: async (...a) => (await moulded(...a)).facts,
  get: async (...a) => (await drawn(...a)).get,
}
const JOINED = ['strike', 'agents']
const FILLED: Record<string, Act['filled']> = { top: [0.26, 0.78], strike: [0.07, 0.59], body: [0.09, 0.61], time: [0.07, 0.57], hit: [0.06, 0.58], agents: [0.04, 0.55], facts: [0.08, 0.39], get: [0.16, 0.47] }

export const acts = (sections: Iterable<HTMLElement>): Act[] => [...sections].map((section) => ({ section, words: section.querySelector<HTMLElement>('.words')!, joined: JOINED.includes(section.id), filled: FILLED[section.id], load: WORLDS[section.id] }))

/** The words that are seen, as boxes in pixels from the chapter's own corner. */
const boxes = (words: HTMLElement) => {
  const from = words.getBoundingClientRect()
  return [...words.children]
    .map((c) => c.getBoundingClientRect())
    .filter((r) => r.height)
    .map((r) => ({ left: r.left, top: r.top - from.top, right: r.right, bottom: r.bottom - from.top }))
}

/** Where the words of a chapter stand: left, top, right, bottom. */
export function stand(words: HTMLElement): [number, number, number, number] {
  const all = boxes(words)
  return [Math.min(...all.map((r) => r.left)), Math.min(...all.map((r) => r.top)), Math.max(...all.map((r) => r.right)), Math.max(...all.map((r) => r.bottom))]
}

/** The free place in a chapter that is higher than wide, pixels from its top: above the words, or in the midst of them where
 *  the headline stands on top. */
export function free(words: HTMLElement): [number, number] {
  const all = boxes(words),
    bar = Number.parseFloat(getComputedStyle(words).getPropertyValue('--bar')) * 0.8
  return all[0].top < bar * 2.5 && all.length > 1 ? [all[0].bottom, all[1].top] : [bar, all[0].top]
}

/** How the composition of a chapter goes into that place (View.fit), in pixels of the page. */
export function fit(act: Act, width: number): [number, number] {
  const [a, b] = free(act.words),
    [from, to] = act.filled.map((v) => v * reach(width)),
    k = Math.min(1, Math.max(0.2, (b - a) / (to - from)))
  return [k, (a + b) / 2 - (k * (from + to)) / 2]
}
