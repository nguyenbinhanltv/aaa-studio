// The chapters drawn in ink. They share one pot: no two of them are ever painted in the same picture.
import type { WebGLRenderer } from 'three'
import type { Chapter } from '../world'
import { action } from './action'
import { Ink } from './ink'
import { opening } from './opening'
import { seal } from './seal'

export function ink(renderer: WebGLRenderer, low: boolean): Record<'top' | 'strike' | 'hit' | 'agents' | 'get', Chapter> {
  let made: Ink | undefined
  const pot = () => {
    if (!made) {
      made = new Ink(renderer, low)
      made.fine = low ? 0.6 : 1
    }
    return made
  }
  const all = { ...opening(pot), ...action(pot), get: seal(pot) }
  all.top.dispose = () => {
    made?.dispose()
    made = undefined
  }
  return all
}
