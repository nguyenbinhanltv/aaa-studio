// Where the avatar engine's files live in this repo. The Charakuru kit kept them under one folder
// (scripts/, skills/, assets/, docs/); here they are spread over the repo (docs/architecture/overview.md):
//   pipelines/avatar      the agent CLIs and Blender scripts (the kit's scripts/ and the skills' scripts/)
//   apps/api/avatar       the store, the agent requests and the routes (the kit's server*.mjs, scripts/store, scripts/requests)
//   packages/avatar       the shared domain (the kit's public/*.mjs) and assets/ (donor rig, expression poses, walk motion)
//   .agents/skills        the eight production skills; .agents/avatar the agent instructions
// The repo root plays the kit folder's part: request texts and `begin` name paths relative to it.
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '..', '..')
export const SCRIPTS = path.join(ROOT, 'pipelines', 'avatar')
export const SKILLS = path.join(ROOT, '.agents', 'skills')
export const ASSETS = path.join(ROOT, 'packages', 'avatar', 'assets')
export const AGENT_DOCS = path.join(ROOT, '.agents', 'avatar')

/** A CLI or Blender script of pipelines/avatar. */
export const script = (...parts) => path.join(SCRIPTS, ...parts)
/** The SKILL.md of one of the eight skills. */
export const skillFile = (name) => path.join(SKILLS, name, 'SKILL.md')
