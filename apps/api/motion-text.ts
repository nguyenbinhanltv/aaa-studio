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

const Arm = z
  .strictObject({
    at: three(3),
    from: z.enum(['floor', 'hips', 'chest', 'shoulder', 'head', 'leftKnee', 'rightKnee', 'otherHand']).optional(),
    rest: z.enum(['head', 'trunk', 'leg', 'arm', 'hand', 'floor']).optional(),
    elbow: way.optional(),
    fingers: way.optional(),
    palm: way.optional(),
    wrist: z.strictObject({ roll: number(80), bend: z.tuple([number(80), number(40)]) }).optional(),
    curl: number(0, 1).optional(),
    shape: z.enum(['point', 'two', 'thumb', 'spread']).optional(),
    lift: z.tuple([number(45), number(45)]).optional(),
    behind: z.literal(true).optional(),
  })
  .superRefine(({ at, from, fingers, palm, wrist }, c) => {
    if (wrist && (fingers || palm)) c.addIssue('"wrist" takes the place of "fingers" and "palm": give one or the other')
    if (from === 'shoulder' && at.some((x) => Math.abs(x) > REACH)) c.addIssue({ code: 'custom', path: ['at'], message: `From the shoulder "at" is in lengths of the arm: each at most ${REACH}` })
  })
  .meta({ id: 'MotionArm', description: 'Where a wrist is, seen from "from", and which way the elbow, the fingers and the palm point.' })
/** How far a hand can be from its shoulder, in lengths of the arm; more would only be cut. */
const REACH = 1.2
const Leg = z
  .strictObject({
    toe: z.tuple([number(3), number(3)]).optional(),
    ankle: z.tuple([number(3), number(0, 3), number(3)]).optional(),
    lies: z.literal(true).optional(),
    yaw: number(180).optional(),
    pitch: number(-90, 180).optional(),
    tip: number(60).optional(),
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
const PARTS = { hips: three(2), pelvis: turn, chest: turn, head: turn, L: Arm, R: Arm, l: Leg, r: Leg }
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
  .array(z.strictObject({ t: z.number().min(0).max(LONGEST, `At most ${LONGEST} s`), pose: Pose }))
  .min(2)
  .max(60)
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
})

const Held = z.strictObject({ pose: Pose, sway: number(0, 3).optional() }), Moving = z.strictObject({ keys: Keys }), Going = z.strictObject({ gait: Gait })
/** A motion as whoever writes it says it: a part of a pose that is left out is as in standing. One form and not three, so that what
 *  is wrong is said of the one that was meant. */
export const MotionText = z
  .strictObject({ ...Held.partial().shape, ...Moving.partial().shape, ...Going.partial().shape })
  .superRefine(({ pose, sway, keys, gait }, c) => {
    if ([pose, keys, gait].filter(Boolean).length !== 1) c.addIssue('Give "pose", "keys" or "gait", one of the three')
    else if (sway !== undefined && !pose) c.addIssue('"sway" goes with "pose"')
  })
  .transform((text) => text as z.output<typeof Held> | z.output<typeof Moving> | z.output<typeof Going>)
export type MotionText = z.output<typeof MotionText>

// ---- Whole and brief -----------------------------------------------------------------------------------------------------
type Said = z.output<typeof Pose>
type Part = keyof typeof PARTS
type WholePose = Said & Required<Pick<Said, Part>>
/** A motion with every part of its poses, as the document keeps it: what standing looks like may change one day, and nothing that
 *  was written moves with it. */
export type WholeText = { pose: WholePose; sway?: number } | { keys: { t: number; pose: WholePose }[] } | { gait: z.output<typeof Gait> }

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
let read: { stand: WholePose; motions: LibraryMotion[] } | undefined
const library = () => (read ??= JSON.parse(readFileSync(new URL('motion-library.json', import.meta.url), 'utf8')) as NonNullable<typeof read>)
/** The motions of the library, those every character has first. */
export const libraryMotions = (): readonly LibraryMotion[] => library().motions

const posed = <P extends Said, Q>(text: { pose: P; sway?: number } | { keys: { t: number; pose: P }[] } | { gait: z.output<typeof Gait> }, one: (pose: P) => Q) =>
  'gait' in text ? text : 'keys' in text ? { keys: text.keys.map(({ t, pose }) => ({ t, pose: one(pose) })) } : { ...text, pose: one(text.pose) }
/** With each part that was left out, as it is in standing. */
export const whole = (text: MotionText): WholeText => posed(text, (pose): WholePose => ({ ...library().stand, ...pose }))
/** Without the parts that are as in standing: to be read, and to be sent again. */
export const brief = (text: WholeText): MotionText => {
  const { stand } = library()
  return posed(text, (pose): Said => Object.fromEntries(Object.entries(pose).filter(([part, is]) => !isDeepStrictEqual(is, stand[part as Part]))))
}
/** How many frames it has, on every body. */
export const framesOf = (text: MotionText) => ('gait' in text ? text.gait.frames : 'keys' in text ? frameOf(text.keys.at(-1)!.t) : HELD)
