// Which arguments of a picture go together (docs/planning/humanoit.md, HU6), read by the tool before anything is moved
// (apps/mcp/window.ts) and by the page itself (apps/studio/agent/act.ts), which scripts ask without the tool.

/** What says where the picture is, or from where it is seen. */
const PLACE = ['item', 'clip', 'frame', 'move', 'step', 'camera', 'ground', 'frames', 'reference', 'round', 'spot', 'flat'] as const
/** The figure from one place only has no sides to go round, and several moments are of one side. */
const WITH = {
  round: { not: ['frames'], why: 'It shows one moment from several sides: ask for each frame by itself.' },
  spot: { not: ['camera', 'round', 'frames', 'reference'], why: 'It is the camera of one picture, given back: it goes with "item", "clip" and "frame" or "move" and "step", and "ground".' },
  note: { not: [...PLACE, 'show'], why: 'The note brings its own item, clip, frame, camera and look.' },
} as const
/** What an agent calls a reference picture by (./reference-kinds.ts). */
const PICTURE = /^ref-[a-f0-9]{10}$/
/** What the item can be drawn in for a picture. */
export const SHOW = ['original', 'clay', 'wireframe'] as const
const words = (list: string[]) => list.map((k) => `"${k}"`).join(' and ')

/** Why these arguments give no picture; undefined when they do. Whether "reference" is a video, which has no sides to go round
 *  with, only the page knows. */
export function clash(a: Record<string, unknown>): string | undefined {
  const given = (k: string) => a[k] !== undefined && !(k === 'reference' && a[k] === false)
  for (const [k, { not, why }] of Object.entries(WITH)) {
    const beside = given(k) ? not.filter(given) : []
    if (beside.length) return `"${k}" does not go with ${words([...beside])}. ${why}`
  }
  if (given('round')) {
    const { round } = a
    if (a.camera === 'back') return '"round" does not go with the camera "back", which is a side itself: 180. It goes round all of the item ("full"), or a part: "portrait", an arm, a hand, the feet.'
    if (!Array.isArray(round) || !round.length || round.length > 4 || round.some((x) => typeof x !== 'number' || !(x >= 0 && x <= 360))) return '"round" is a list of 1 to 4 sides, in degrees from 0 to 360: 0 is the front, 90 its own left, 180 behind, 270 its own right.'
  }
  if (given('reference') && a.reference !== true && !(typeof a.reference === 'string' && PICTURE.test(a.reference))) return '"reference" is true, for what the user keeps with the clip, or the "id" of a picture as window_state tells it, such as "ref-0123456789".'
  if (given('flat') && typeof a.flat !== 'boolean') return '"flat" is true or false.'
  if (given('show') && !SHOW.some((x) => x === a.show)) return `"show" is one of ${SHOW.map((x) => `"${x}"`).join(', ')}.`
  if (given('spot')) {
    const { spot } = a
    // Within reach of the stage, and with something between the eye and what it looks at.
    if (!Array.isArray(spot) || spot.length !== 6 || spot.some((x) => typeof x !== 'number' || !(Math.abs(x) < 1000)) || Math.hypot(spot[0] - spot[3], spot[1] - spot[4], spot[2] - spot[5]) < 0.01) return '"spot" is the six numbers that an earlier picture gave as its "spot", as they are.'
  }
}
