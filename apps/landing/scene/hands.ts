// What passes between the page and its pictures. page.ts writes what the visitor's hands do, the chapters read it; the
// chapters say where in the picture the page's own words belong.
export interface Hands {
  /** Degrees the visitor has turned the plastic figure (chapter 2). */
  turn: number
  /** Which of the workshop's seven steps the plastic figure is at, 0 to 6 (chapter 2). */
  step: number
  /** The frame picked on the ruler, 0 to 35, and how far the picture has gone there from the frame the scroll is on
   *  (chapter 3). */
  frame: number
  picked: number
  /** The frames the effect and the sound start on, and the frame that plays, or -1 (chapter 4). */
  effect: number
  sound: number
  play: number
  /** How far each request has been carried out, 0 to 1 (chapter 5). */
  asks: { wider: number; earlier: number; colour: number }
  /** What the visitor has drawn: strokes of points, -1 to 1 from the middle, right and up; how much of the last is there
   *  (chapter 7). */
  drawn: [number, number][][]
  wet: number
  /** Where the names of the four jobs stand in the picture, -1 to 1 from its middle, right and up; the one that is told
   *  (chapter 1). */
  layers: [number, number][]
  layer: number
}
export const hands: Hands = { turn: 0, step: 0, frame: 0, picked: 0, effect: 7, sound: 20, play: -1, asks: { wider: 0, earlier: 0, colour: 0 }, drawn: [], wet: 1, layers: [], layer: -1 }
