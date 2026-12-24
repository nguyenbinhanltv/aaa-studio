// The tools for release packages, off unless the server is started with --packages: they answer what the store answers.
import { z } from 'zod'
import { id } from '../api/db.ts'
import { ask, type RowName } from './reach.ts'
import { STORE } from '../api/routes/index.ts'
import type { Tool } from './tools.ts'

const rev = z.number().int().positive()
const project = z.string().max(64).describe('The id of the project.')
const sha = z.string().regex(/^[a-f0-9]{64}$/)
const ref = z.object({ project, asset: id, rev })
const REF = { project: 'my-game', asset: 'sword', rev: 3 }, HASH = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08'
const row = <N extends RowName & keyof typeof STORE>(name: string, title: string, address: N, input: z.ZodObject, example: Record<string, unknown>, send: (a: any) => { params?: Record<string, string | number>; query?: Record<string, string | undefined>; body?: unknown } = () => ({})): Tool => ({
  name,
  title,
  description: STORE[address].does,
  input: input.strict(),
  example,
  output: z.object({ answer: z.unknown() }),
  run: async (a) => ({ data: { answer: await ask(address, a.project, send(a)) } }),
})
const version = ({ asset, rev }: { asset: string; rev: number }) => ({ body: { asset, rev } })

export const PACKAGES: Tool[] = [
  row('studio_capabilities', 'What a project is', 'capabilities', z.object({ project }), { project: 'my-game' }),
  row('asset_search', 'Search the store\'s assets', 'assets.list', z.object({ project, q: z.string().max(128).optional(), cursor: id.optional() }), { project: 'my-game', q: 'sword' }, ({ q, cursor }) => ({ query: { q, cursor } })),
  row('asset_inspect', 'One version of an asset', 'assets.read', ref, REF, ({ asset, rev }) => ({ params: { asset, rev } })),
  row('bundle_validate', 'Try a package without saving', 'bundles.validate', ref, REF, version),
  row('review_get', 'The decisions on a package', 'reviews.read', z.object({ project, bundle: sha }), { project: 'my-game', bundle: HASH }, ({ bundle }) => ({ params: { bundle } })),
  row('bundle_resolve', 'Check a published package', 'releases.read', z.object({ project, name: id, version: rev, hash: sha }), { project: 'my-game', name: 'sword', version: 1, hash: HASH }, ({ name, version, hash }) => ({ params: { name, version }, query: { hash } })),
  row('request_plan', 'What a check would do', 'jobs.plan', ref, REF, version),
  row('job_status', 'How a job stands', 'jobs.read', z.object({ project, job: id }), { project: 'my-game', job: '2f5c1f4e-55a5-4c55-9a3d-0f8a0e8a4b11' }, ({ job }) => ({ params: { job } })),
]
