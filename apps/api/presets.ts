// The two kinds of preset a program may write into a project (changes.ts), described field by field. The Studio reads them
// by its own rules (apps/studio/vfx/preset.ts `validate`, apps/studio/shaderlab.ts): what is refused there is refused here,
// which tests/mcp.mjs compares. The store itself never reads a preset the Studio saved.
import { z } from 'zod'

const number = z.number()
const colour = z.string().regex(/^#[0-9a-f]{6}$/i)
/** A value a shader is held at. */
const held = z.union([number, colour, z.array(number).min(2).max(4)]).describe('A number, a colour "#rrggbb", or a vector of 2 to 4 numbers.')

export const SkillPreset = z
  .strictObject({
    schema: z.literal('vesper-skill-preset'),
    version: z.literal(1),
    source: z.string().max(200).describe('The effect it is for: "game:<character>:<move>", as a saved preset has it.'),
    seed: z.number().int().min(0).max(0xffffffff).describe('The same number gives the same picture.'),
    ramp: z
      .array(z.tuple([number, number.min(0.05).max(4)]))
      .min(2)
      .max(8)
      .refine((r) => r[0][0] === 0 && r.at(-1)![0] === 1 && r.every(([t], i) => !i || t > r[i - 1][0]), 'The first t is 0, the last is 1, and each is above the one before.')
      .describe('The speed over the move as points [t, rate]: t from 0 to 1, rate 1 is as made. [[0, 1], [1, 1]] changes nothing.'),
    layers: z.record(z.string(), z.strictObject({ on: z.boolean(), gain: number.min(0).max(1).optional() })).describe('The layers that are on; "gain" is for the shake of the camera.'),
    blade: z.record(z.string(), z.union([number, z.tuple([number, number, number])])).optional().describe('Values of the shader the project tunes: a number or [r, g, b].'),
    uniforms: z.record(z.string().regex(/\|/, 'Written "<material>|<uniform>".'), held).optional().describe('Held values by "<material>|<uniform>".'),
  })
  .meta({ id: 'SkillPreset', description: 'The look of one move: its speed, its layers and its colours.' })

export const ShaderPreset = z
  .record(z.string().min(1).max(300), z.record(z.string().min(1).max(120), held))
  .refine((p) => Object.keys(p).length > 0, 'It holds no value.')
  .meta({ id: 'ShaderPreset', description: 'Held values by the key of a material, then by the name of its uniform.' })
