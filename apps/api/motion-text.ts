// A motion written as text, as an agent sends it and the document keeps it (docs/studio/agents/poses.md). What the numbers mean
// stands in packages/animation/text.ts, where the page solves them on a body. The server knows only the form and its limits, and
// says in words what is wrong; whether the pose looks right, nobody can tell from numbers.
//
// A new field there is a new field here.
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'

/** Frames a second of every written motion, and of a held pose until it comes round again. */
export const FPS = 60
const HELD = 288

// ---- The form ------------------------------------------------------------------------------------------------------------
const number = (least: number, most = -least) => z.number().min(Math.min(least, most)).max(Math.max(least, most))
const three = (most: number) => z.tuple([number(most), number(most), number(most)])
/** A direction, of any length but none. */
const way = three(1000).refine((v) => Math.hypot(...v) > 1e-6, 'A direction of zeros points nowhere')
const Wrist = z.strictObject({ roll: number(80), bend: z.tuple([number(80), number(40)]) })

const Arm = z
  .strictObject({
    at: three(3),
    from: z.enum(['floor', 'hips', 'chest', 'shoulder', 'head', 'leftKnee', 'rightKnee', 'otherHand']).optional(),
    rest: z.enum(['head', 'trunk', 'leg', 'arm', 'hand', 'floor']).optional(),
    elbow: way.optional(),
    fingers: way.optional(),
    palm: way.optional(),
    wrist: Wrist.optional(),
    curl: number(0, 1).optional(),
    shape: z.enum(['point', 'two', 'thumb', 'spread', 'grip']).optional(),
    lift: z.tuple([number(45), number(45)]).optional(),
    behind: z.union([z.literal(true), z.literal('near')]).optional(),
  })
  .superRefine(({ at, from, fingers, palm, wrist, behind }, c) => {
    if (wrist && (fingers || palm)) c.addIssue('"wrist" takes the place of "fingers" and "palm": give one or the other')
    if (from === 'shoulder' && at.some((x) => Math.abs(x) > REACH)) c.addIssue({ code: 'custom', path: ['at'], message: `From the shoulder "at" is in lengths of the arm: each at most ${REACH}` })
    if (behind === 'near' && from !== 'hips') c.addIssue('"behind": "near" goes with "from": "hips": how far the wrist is behind what the body wears there')
  })
  .meta({ id: 'MotionArm', description: 'Where a wrist is, seen from "from", and which way the elbow, the fingers and the palm point.' })
/** How far a hand can be from its shoulder, in lengths of the arm; more would only be cut. */
const REACH = 1.2
/** Whoever goes round does not stop at half of it: the turn of the hips and of a foot goes on. */
const ROUND = 720
const Leg = z
  .strictObject({
    toe: z.tuple([number(3), number(3)]).optional(),
    ankle: z.tuple([number(3), number(0, 3), number(3)]).optional(),
    lies: z.literal(true).optional(),
    yaw: number(ROUND).optional(),
    pitch: number(-90, 180).optional(),
    tip: number(90).optional(),
    toes: number(90).optional(),
    knee: way.optional(),
  })
  .superRefine(({ toe, ankle, lies }, c) => {
    if (!toe === !ankle) c.addIssue('A foot stands ("toe") or is in the air ("ankle"): give one of the two')
    else if (lies && !ankle) c.addIssue('"lies" goes with "ankle"')
  })
  .meta({ id: 'MotionLeg', description: 'Where a foot stands ("toe"), or where it is in the air ("ankle").' })
/** A hand that is put from the other one, or lies on that arm, waits until the other is there. */
const waits = (arm?: z.output<typeof Arm>) => arm?.from === 'otherHand' || arm?.rest === 'arm' || arm?.rest === 'hand'
const turn = three(180)
const PARTS = { hips: three(2), pelvis: z.tuple([number(180), number(ROUND), number(180)]), chest: turn, head: turn, L: Arm, R: Arm, l: Leg, r: Leg }
const Pose = z
  .strictObject({
    ...z.strictObject(PARTS).partial().shape,
    sits: z.literal(true).optional(),
    down: z.literal(true).optional(),
    wall: z.literal(true).optional(),
  })
  .refine(({ L, R }) => !(waits(L) && waits(R)), 'Each hand waits for the other: only one of "L" and "R" can have "from": "otherHand", or "rest": "arm" or "hand"')
  .meta({ id: 'MotionPose', description: 'A pose: "L" and "R" are the arms, "l" and "r" the legs, metres and degrees. What is left out is as in standing.' })

const LONGEST = 30
const frameOf = (t: number) => Math.round(t * FPS)
const Keys = z
  .array(z.strictObject({ t: z.number().min(0).max(LONGEST, `At most ${LONGEST} s`), pose: Pose, hit: z.literal(true).optional() }))
  .min(2)
  .max(80)
  .superRefine((keys, c) => {
    const no = (i: number, message: string) => c.addIssue({ code: 'custom', path: [i, 't'], message })
    if (keys[0] && frameOf(keys[0].t)) no(0, 'The first key is at 0')
    keys.forEach(({ t }, i) => i && frameOf(t) <= frameOf(keys[i - 1].t) && no(i, `Key ${i + 1} is not after key ${i}: keys are at least 1/${FPS} s apart`))
  })
/** The least and the most of each number: metres, or degrees. */
const Gait = z.strictObject({
  frames: z.number().int().min(20).max(240).refine((n) => n % 2 === 0, '"frames" is an even number'),
  speed: number(0, 10),
  stance: number(0.1, 0.9),
  front: number(1),
  wide: number(0, 1),
  strike: number(90),
  off: number(90),
  lift: number(0, 1),
  bob: number(0.3),
  low: number(0.5),
  mid: number(1),
  sway: number(0.3),
  yaw: number(45),
  list: number(45),
  lean: number(60),
  chest: number(60),
  twist: number(60),
  swing: number(0, 3),
  run: z.literal(true).optional(),
  nod: number(60).optional(),
  back: z.literal(true).optional(),
  hang: z.literal(true).optional(),
  surge: number(0, 0.3).optional(),
  aside: z.enum(['left', 'right']).optional(),
  bent: number(0, 3).optional(),
  loose: number(0, 60).optional(),
  hands: Wrist.optional(),
})
  .refine(({ aside, back }) => !(aside && back), 'Sideways or backwards: "aside" and "back" do not go together')
  .refine(({ stance, run }) => run || stance >= 0.5, 'Whoever walks has a foot on the floor all the time: "stance" at least 0.5, or "run"')
  .meta({ id: 'MotionGait', description: 'A way of going: one cycle of two steps, which goes on and on.' })

const Stood = z.strictObject({ pose: Pose, sway: number(0, 3).optional() })
/** The hand that holds a sword, which stands in the picture then. */
const armed = { sword: z.enum(['left', 'right']).optional() }
const Held = Stood.extend(armed)
const Moving = z.strictObject({
  ...armed,
  keys: Keys,
  loop: z.literal(true).optional(),
  goes: z.tuple([number(3), number(3)]).refine((v) => Math.hypot(...v) >= 0.01, 'It goes nowhere: leave "goes" out').optional(),
})
const Going = z.strictObject({ gait: Gait })
/** Steps between a stand and a walk, or round on the spot. */
const Paces = z.strictObject({ stand: Stood, start: Gait.optional(), stop: Gait.optional(), turn: number(180).optional() })

/** What a motion by its keys says of its end: a loop is where it began again, and one that goes somewhere has gone there. */
function ends({ keys, loop, goes }: z.output<typeof Moving>, c: z.RefinementCtx) {
  // Too few keys were refused already, and this is asked all the same.
  if (keys.length < 2) return
  const last = keys.length - 1, [a, b] = [keys[0], keys[last]].map(({ pose }) => ({ ...library().stand, ...pose }))
  const no = (message: string) => c.addIssue({ code: 'custom', path: ['keys', last, 'pose'], message })
  if (loop && goes) c.addIssue('"goes" is of a motion that ends somewhere else, and one with "loop" ends where it began')
  else if (loop && !isDeepStrictEqual(a, b)) no('With "loop" the last pose is the first one again')
  // Where it is by then is read off the hips (packages/animation/clip.ts, wayOf): what they lack there would be a jump.
  else if (goes && Math.hypot(b.hips[0] - a.hips[0] - goes[0], b.hips[2] - a.hips[2] - goes[1]) > 0.1 * Math.hypot(...goes))
    no(`"goes" says that all of it ends ${goes[0]} to its left and ${goes[1]} ahead, so the last pose stands there: its "hips", "l" and "r" as far from the first one's`)
}
/** What steps are made of (packages/animation/paces.ts): a plain stand, whose arms hang and whose feet both stand, and a walk ahead. */
function steps({ stand, start, stop, turn }: z.output<typeof Paces>, c: z.RefinementCtx) {
  const { L, R, l, r, sits, down, wall } = { ...library().stand, ...stand.pose }, gait = start ?? stop
  if ([start, stop, turn].filter((x) => x !== undefined).length !== 1) c.addIssue('"stand" goes with "start", "stop" or "turn", one of the three')
  const hangs = (arm: z.output<typeof Arm>) => arm.from === 'shoulder' && arm.elbow && arm.wrist && arm.curl !== undefined && !(arm.rest || arm.shape || arm.lift || arm.behind)
  const flat = (leg: z.output<typeof Leg>) => leg.toe && leg.yaw !== undefined && !(leg.pitch || leg.tip)
  if (sits || down || wall || ![L, R].every(hangs) || ![l, r].every(flat))
    c.addIssue({ code: 'custom', path: ['stand', 'pose'], message: 'Steps begin or end in a plain stand: both arms hang ("from": "shoulder", with "elbow", "wrist" and "curl", and nothing else) and both feet are flat on the floor ("toe" and "yaw")' })
  if (gait && (gait.run || gait.back || gait.aside || gait.stance > 0.75 || gait.frames < 40 || gait.frames > 120 || gait.speed < 0.1))
    c.addIssue({ code: 'custom', path: [start ? 'start' : 'stop'], message: 'These steps are of a walk ahead: "stance" 0.5 to 0.75, "frames" 40 to 120, "speed" at least 0.1, without "run", "back" and "aside"' })
  if (turn !== undefined && Math.abs(turn) < 1) c.addIssue({ code: 'custom', path: ['turn'], message: 'It turns nowhere: 1 to 180 degrees, + to its left' })
}
/** A motion as whoever writes it says it: a part of a pose that is left out is as in standing. One form and not four, so that what
 *  is wrong is said of the one that was meant. */
export const MotionText = z
  .strictObject({ ...Held.partial().shape, ...Moving.partial().shape, ...Going.partial().shape, ...Paces.partial().shape })
  .superRefine((text, c) => {
    const { pose, sway, sword, keys, loop, goes, gait, stand, start, stop, turn } = text
    if ([pose, keys, gait, stand].filter(Boolean).length !== 1) c.addIssue('Give "pose", "keys", "gait" or "stand", one of the four')
    else if (sway !== undefined && !pose) c.addIssue('"sway" goes with "pose"')
    else if (sword && !pose && !keys) c.addIssue('"sword" goes with "pose" or "keys"')
    else if ((loop || goes) && !keys) c.addIssue(`"${loop ? 'loop' : 'goes'}" goes with "keys"`)
    else if ((start ?? stop ?? turn) !== undefined && !stand) c.addIssue('"start", "stop" and "turn" go with "stand"')
    else if (keys) ends({ ...text, keys }, c)
    else if (stand) steps({ ...text, stand }, c)
  })
  .transform((text) => text as TextOf<Said>)
export type MotionText = z.output<typeof MotionText>

// ---- Whole and brief -----------------------------------------------------------------------------------------------------
type Said = z.output<typeof Pose>
type Side = NonNullable<z.output<typeof armed.sword>>
type Standing<P> = { pose: P; sway?: number }
type Walk = z.output<typeof Gait>
type TextOf<P> =
  | (Standing<P> & { sword?: Side })
  | (Omit<z.output<typeof Moving>, 'keys'> & { keys: { t: number; pose: P; hit?: true }[] })
  | { gait: Walk }
  | ({ stand: Standing<P> } & ({ start: Walk } | { stop: Walk } | { turn: number }))
type Part = keyof typeof PARTS
type WholePose = Said & Required<Pick<Said, Part>>
/** A motion with every part of its poses, as the document keeps it: what standing looks like may change one day, and nothing that
 *  was written moves with it. */
export type WholeText = TextOf<WholePose>

/** A motion of the library, as tools/motion/texts.mjs writes it. */
export interface LibraryMotion {
  id: string
  name: string
  nameVi: string
  group: string
  groupVi: string
  /** What the body does in it. */
  about: string
  aboutVi: string
  fps: number
  frames: number
  /** Every character has it by itself. */
  base?: true
  text: WholeText
}
/** A set of moves of the library: its clip plays three attacks in a row. */
export interface LibrarySet extends Omit<LibraryMotion, 'base' | 'text'> {
  /** The motions that come with it, its stance first. */
  moves: string[]
  hits: number[]
}
let read: { stand: WholePose; motions: LibraryMotion[]; sets: LibrarySet[] } | undefined
const library = () => (read ??= JSON.parse(readFileSync(new URL('motion-library.json', import.meta.url), 'utf8')) as NonNullable<typeof read>)
/** The motions of the library, those every character has first. */
export const libraryMotions = (): readonly LibraryMotion[] => library().motions
export const librarySets = (): readonly LibrarySet[] => library().sets

const posed = <P extends Said, Q>(text: TextOf<P>, one: (pose: P) => Q): TextOf<Q> =>
  'gait' in text ? text : 'keys' in text ? { ...text, keys: text.keys.map(({ pose, ...key }) => ({ ...key, pose: one(pose) })) } : 'stand' in text ? { ...text, stand: { ...text.stand, pose: one(text.stand.pose) } } : { ...text, pose: one(text.pose) }
/** With each part that was left out, as it is in standing. */
export const whole = (text: MotionText): WholeText => posed(text, (pose): WholePose => ({ ...library().stand, ...pose }))
/** Without the parts that are as in standing: to be read, and to be sent again. */
export const brief = (text: WholeText): MotionText => {
  const { stand } = library()
  return posed(text, (pose): Said => Object.fromEntries(Object.entries(pose).filter(([part, is]) => !isDeepStrictEqual(is, stand[part as Part]))))
}
/** The frames its blows land on. */
export const hitsOf = (text: MotionText) => ('keys' in text ? text.keys.flatMap(({ t, hit }) => (hit ? [frameOf(t)] : [])) : [])
/** How many frames it has, on every body. */
export function framesOf(text: MotionText) {
  if ('gait' in text) return text.gait.frames
  if ('keys' in text) return frameOf(text.keys.at(-1)!.t)
  if (!('stand' in text)) return HELD
  // As packages/animation/paces.ts has them: the first step of a walk and half of its cycle; the last one, which lands later where a
  // slow walk leaves the floor late; and two or four round.
  if ('start' in text) return 38 + text.start.frames / 2
  if ('turn' in text) return 29 + 40 * Math.ceil(Math.abs(text.turn) / 100)
  const { frames, stance } = text.stop
  return Math.max(32, Math.floor(stance * frames) - frames / 2 + 17) + 26
}
