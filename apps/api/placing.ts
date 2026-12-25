// The effects of the library in a project (docs/planning/agent-access.md, AX5): where one stands on a character and when it
// plays, and the colours and numbers an effect has here. The Studio reads both by its own rules (apps/studio/vfx/placed.ts,
// tweaks.ts): what is refused there is refused here, which tests/mcp.mjs compares. The store never reads what the Studio
// saved; changes.ts puts single changes on it by these rules. So it is with the sounds on frames of a clip
// (apps/studio/sfx/placed.ts), at the end.
import { z } from 'zod'
import { ensure } from './db.ts'

/** How many play on one clip, and how many a project holds. */
export const PER_CLIP = 6, PER_PROJECT = 200

/** What is written down for one placed effect, under an id of its own. */
export const Placed = z
  .strictObject({
    effect: z.string().describe('An id of "effects".'),
    item: z.string().describe('The item it stands on: an id of "items", "model:<id>" or "avatar:<id>".'),
    clip: z.string().optional().describe('The one clip it plays on; without it, every clip of the item.'),
    frame: z.number().int().nonnegative().describe('The frame of the clip it begins at, at the clip\'s own rate.'),
    rated: z.literal(true).optional().describe('On a clip of a saved model: the frame is counted at the rate of its file. Without it, at 30 frames a second, as the Studio once did.'),
    anchor: z.enum(['clip', 'pos', 'tip', 'hilt', 'socket']).optional().describe('Where: "clip" goes with the move, "pos" is where the item stands, "socket" is a bone; "tip" and "hilt" are the blade of the fight. Without it, the best place the item has.'),
    bone: z.string().optional().describe('The bone of "socket", or the one something is thrown from.'),
    offset: z.array(z.number()).length(3).describe('Metres from there: x, y (up), z.'),
    scale: z.number().describe('1 is as made.'),
  })
  .meta({ id: 'PlacedEffect', description: 'An effect of the library on an item of the project.' })
export type Placed = z.infer<typeof Placed>

const name = z.string().min(1).max(200)
/** One change of it: with "placed" what is named changes and the rest stays; without, one more is placed. */
export const PLACING = {
  placed: z.string().max(80).optional().describe('The id of an effect already placed, to change it: what you leave out stays as it is. Left out, one more is placed.'),
  remove: z.literal(true).optional().describe('Takes the effect "placed" out; nothing else is given then.'),
  effect: z.string().min(1).max(120).optional().describe('The id of an effect with "placeable".'),
  item: name.optional().describe('The item it stands on, by its id.'),
  clip: name.nullable().optional().describe('The name of the clip it plays on; null, or left out for a new one: every clip of the item.'),
  frame: z.number().int().nonnegative().max(1e6).optional().describe('The frame of the clip it begins at; left out, the first.'),
  anchor: z.enum(['socket', 'pos', 'clip']).nullable().optional().describe('Where: "socket" on a bone, "pos" where the item stands, "clip" along the swings, steps or throws of the move (only an effect with "follows", and without a frame: the move says when). null or left out: the best place there is, the hand that holds the weapon as a rule.'),
  bone: name.nullable().optional().describe('The bone for "socket". Only the open Studio knows their names; left out, the hand that holds the weapon.'),
  offset: z.tuple([z.number(), z.number(), z.number()]).refine((v) => v.every((x) => Math.abs(x) <= 100), 'At most 100 m.').optional().describe('Metres from there: x, y (up), z.'),
  scale: z.number().min(0.1).max(3).optional().describe('1 is as made.'),
}

/** The range of each number an effect can have, as the Studio's sliders have it. */
const colour = z.string().regex(/^#[0-9a-f]{6}$/i, 'A colour is written "#rrggbb".')
const own = {
  scale: z.number().min(0.25).max(2.5),
  density: z.number().min(0.2).max(2),
  turbulence: z.number().min(0).max(2),
  rate: z.number().min(0.25).max(3),
  seed: z.number().int().min(1).max(9999),
}
const SAYS = { scale: 'Its size; 1 is as made.', density: 'How much there is of it.', turbulence: 'How restless it is.', rate: 'Its speed.', seed: 'Another number gives another variation.' }
/** What a project keeps for an effect: what differs from how it was made. */
export const EffectSettings = z
  .strictObject({ colors: z.array(colour).length(3).describe('Its three colours.'), ...own })
  .partial()
  .meta({ id: 'EffectSettings', description: 'The colours and numbers an effect has in this project, where they differ from how it was made.' })
export type EffectSettings = z.infer<typeof EffectSettings>
/** One change of them: null puts one back as made. */
export const SETTINGS = z.strictObject({
  colors: z.tuple([colour.nullable(), colour.nullable(), colour.nullable()]).nullable().optional().describe('Its three colours, as "colors" of the effect lists them; null in place of one leaves it as it is.'),
  ...(Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v.nullable().optional().describe(SAYS[k as keyof typeof own])])) as { [K in keyof typeof own]: z.ZodOptional<z.ZodNullable<(typeof own)[K]>> }),
})

// ---- What a change makes of what is there ----------------------------------------------------------------------------
export interface Effect {
  id: string
  name: string
  placeable?: true
  /** It can go with the swings, steps or throws of a move. */
  follows?: true
  /** Its three colours as made; an effect without them has no settings. */
  colors?: string[]
}
/** The item, and the clip when it is one of a list: the frames it has. Undefined when there is no such thing. */
export type Where = (item: string, clip?: string) => Promise<{ frames?: number } | undefined>

export async function placing(was: Placed | undefined, c: z.infer<z.ZodObject<typeof PLACING>>, others: Placed[], effects: Effect[], where: Where): Promise<Placed | undefined> {
  ensure(c.placed === undefined || was, 'NOT_PLACED')
  if (c.remove) {
    ensure(was, 'NOT_PLACED')
    return undefined
  }
  /** What was given, or what was there; null is "none". */
  const now = <K extends keyof Placed>(given: Placed[K] | null | undefined, key: K) => (given === undefined ? was?.[key] : (given ?? undefined))
  const effect = effects.find((e) => e.id === (c.effect ?? was?.effect)),
    item = c.item ?? was?.item,
    clip = c.item && c.item !== was?.item ? (c.clip ?? undefined) : now(c.clip, 'clip'),
    anchor = now(c.anchor, 'anchor'),
    moved = clip !== was?.clip || item !== was?.item || anchor === 'clip',
    frame = c.frame ?? (moved ? 0 : (was?.frame ?? 0))
  ensure(effect?.placeable && (anchor !== 'clip' || effect.follows), 'UNKNOWN_EFFECT')
  const there = item === undefined ? undefined : await where(item, clip)
  ensure(there, 'UNKNOWN_ITEM')
  ensure(!frame || (clip && anchor !== 'clip' && frame < (there.frames ?? Infinity)), 'NO_SUCH_FRAME')
  const here = others.filter((p) => p.item === item),
    on = (name: string) => here.filter((p) => p.clip === name).length,
    beside = here.filter((p) => !p.clip).length + (clip ? on(clip) : Math.max(0, ...here.map((p) => (p.clip ? on(p.clip) : 0))))
  ensure(beside < PER_CLIP && others.length < PER_PROJECT, 'TOO_MANY_PLACED')
  // A bone belongs to the place it was chosen with, and to the item it is of.
  const bone = c.bone !== undefined ? (c.bone ?? undefined) : c.anchor !== undefined || item !== was?.item ? undefined : was?.bone
  // A frame that is given is counted at the clip's own rate; one that stays is counted as it was.
  const rated = !!frame && item!.startsWith('model:') && (c.frame !== undefined || was?.rated)
  return { effect: effect.id, item: item!, ...(clip && { clip }), frame, ...(rated && { rated: true as const }), ...(anchor && { anchor }), ...(bone && { bone }), offset: c.offset ?? was?.offset ?? [0, 0, 0], scale: c.scale ?? was?.scale ?? 1 }
}

// ---- A sound on a frame of a clip ------------------------------------------------------------------------------------
/** How many lie on one clip, and how many a project holds. */
export const SOUNDS_ON_CLIP = 24, SOUNDS_IN_PROJECT = 400

/** What is written down for one placed sound, under an id of its own. */
export const PlacedSound = z
  .strictObject({
    sound: z.string().describe('An id of "sounds".'),
    variant: z.number().int().positive().optional().describe('Which of its takes, from 0; without it, the first.'),
    item: z.string().describe('The item the clip is of: an id of "items", "model:<id>" or "avatar:<id>".'),
    clip: z.string().describe('The clip it is heard on.'),
    frame: z.number().int().nonnegative().describe('The frame of the clip it begins at, at the clip\'s own rate.'),
    rated: z.literal(true).optional().describe('As of a placed effect.'),
    level: z.number().describe('1 is as loud as the library plays it.'),
  })
  .meta({ id: 'PlacedSound', description: 'A sound of the project on a frame of a clip.' })
export type PlacedSound = z.infer<typeof PlacedSound>
/** One change of it, as PLACING has them for an effect. */
export const SOUNDING = {
  sound: name.optional().describe('The id of a sound.'),
  item: name.optional().describe('The item the clip is of, by its id.'),
  clip: name.optional().describe('The name of the clip it is heard on.'),
  frame: PLACING.frame,
  level: z.number().min(0).max(2).optional().describe('How loud, here only: 1 is as the library plays it, 2 twice as loud.'),
  variant: z.number().int().min(0).max(99).optional().describe('Which take of a sound that has several, from 0.'),
  placed: z.string().max(80).optional().describe('The id of a sound already placed, to change it: what you leave out stays as it is. Left out, one more is placed.'),
  remove: z.literal(true).optional().describe('Takes the sound "placed" out; nothing else is given then.'),
}
export async function sounding(was: PlacedSound | undefined, c: z.infer<z.ZodObject<typeof SOUNDING>>, others: PlacedSound[], sounds: { id: string; level?: string }[], where: Where): Promise<PlacedSound | undefined> {
  ensure(c.placed === undefined || was, 'NOT_PLACED')
  if (c.remove) {
    ensure(was, 'NOT_PLACED')
    return undefined
  }
  const said = c.sound ?? was?.sound,
    sound = sounds.find((s) => s.id === said) ?? sounds.find((s) => s.level && s.level === said),
    item = c.item ?? was?.item,
    clip = c.clip ?? (item === was?.item ? was?.clip : undefined),
    frame = c.frame ?? (was && clip === was.clip && item === was.item ? was.frame : 0)
  ensure(sound, 'UNKNOWN_SOUND')
  const there = item === undefined || clip === undefined ? undefined : await where(item, clip)
  ensure(there, 'UNKNOWN_ITEM')
  ensure(frame < (there.frames ?? Infinity), 'NO_SUCH_FRAME')
  ensure(others.filter((p) => p?.item === item && p?.clip === clip).length < SOUNDS_ON_CLIP && others.length < SOUNDS_IN_PROJECT, 'TOO_MANY_PLACED')
  // A take belongs to its sound.
  const variant = c.variant ?? (sound.id === was?.sound ? was.variant : undefined), rated = !!frame && item!.startsWith('model:') && (c.frame !== undefined || was?.rated)
  return { sound: sound.id, ...(variant && { variant }), item: item!, clip: clip!, frame, ...(rated && { rated: true as const }), level: c.level ?? was?.level ?? 1 }
}

export function adjusting(was: EffectSettings | undefined, given: z.infer<typeof SETTINGS> | null, effect: Effect | undefined): EffectSettings | undefined {
  ensure(effect, 'UNKNOWN_EFFECT')
  ensure(effect.colors, 'FIXED_LOOK')
  if (!given) return undefined
  const { colors, ...numbers } = given
  const now: EffectSettings = { ...was }
  if (colors === null) delete now.colors
  else if (colors) now.colors = colors.map((c, i) => (c ?? (now.colors ?? effect.colors!)[i]).toLowerCase())
  for (const [k, v] of Object.entries(numbers) as [keyof typeof numbers, number | null | undefined][])
    if (v === null || (v === 1 && k !== 'seed')) delete now[k]
    else if (v !== undefined) now[k] = v
  if (now.colors?.every((c, i) => c === effect.colors![i].toLowerCase())) delete now.colors
  return Object.keys(now).length ? now : undefined
}
