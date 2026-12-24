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
const row = <N extends RowName & keyof typeof STORE>(name: string, title: string, address: N, input: z.ZodObject, send: (a: any) => { params?: Record<string, string | number>; query?: Record<string, string | undefined>; body?: unknown } = () => ({})): Tool => ({
  name,
  title,
  description: STORE[address].does,
  input,
  output: z.object({ answer: z.unknown() }),
  run: async (a) => ({ data: { answer: await ask(address, a.project, send(a)) } }),
})
const version = ({ asset, rev }: { asset: string; rev: number }) => ({ body: { asset, rev } })

export const PACKAGES: Tool[] = [
  row('studio_capabilities', 'What a project is', 'capabilities', z.object({ project })),
  row('asset_search', 'Search the store\'s assets', 'assets.list', z.object({ project, q: z.string().max(128).optional(), cursor: id.optional() }), ({ q, cursor }) => ({ query: { q, cursor } })),
  row('asset_inspect', 'One version of an asset', 'assets.read', ref, ({ asset, rev }) => ({ params: { asset, rev } })),
  row('bundle_validate', 'Try a package without saving', 'bundles.validate', ref, version),
  row('review_get', 'The decisions on a package', 'reviews.read', z.object({ project, bundle: sha }), ({ bundle }) => ({ params: { bundle } })),
  row('bundle_resolve', 'Check a published package', 'releases.read', z.object({ project, name: id, version: rev, hash: sha }), ({ name, version, hash }) => ({ params: { name, version }, query: { hash } })),
  row('request_plan', 'What a check would do', 'jobs.plan', ref, version),
  row('job_status', 'How a job stands', 'jobs.read', z.object({ project, job: id }), ({ job }) => ({ params: { job } })),
]
