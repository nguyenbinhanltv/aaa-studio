import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { client } from '../api/client.ts'
const api = client('read')
const server = new McpServer({ name: 'aaa-local', version: '1.0.0' })
const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/)
const rev = z.number().int().positive(),
  ref = { asset: id, rev }
function tool(
  name: string,
  description: string,
  schema: z.ZodRawShape,
  read: (args: Record<string, any>) => Promise<unknown>,
) {
  server.registerTool(
    name,
    { description, inputSchema: schema, annotations: { readOnlyHint: true, openWorldHint: false } },
    async (args) => {
      try {
        return { content: [{ type: 'text' as const, text: JSON.stringify(await read(args)) }] }
      } catch (e) {
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : 'BACKEND_UNAVAILABLE',
            },
          ],
        }
      }
    },
  )
}
tool('studio_capabilities', 'Project and local capabilities', {}, () => api('capabilities'))
tool(
  'asset_search',
  'Search catalog',
  { q: z.string().max(128).optional(), cursor: id.optional() },
  ({ q = '', cursor = '' }) => api('assets?' + new URLSearchParams({ q, cursor })),
)
tool('asset_inspect', 'Inspect revision', ref, ({ asset, rev }) =>
  api('assets/' + asset + '/versions/' + rev),
)
tool('bundle_validate', 'Validate without saving', ref, (r) => api('bundles/validate', r))
tool('review_get', 'Inspect review history', { bundle: z.string().regex(/^[a-f0-9]{64}$/) }, (r) =>
  api('reviews/' + r.bundle),
)
tool(
  'bundle_resolve',
  'Check published manifest',
  { name: id, version: rev, hash: z.string().regex(/^[a-f0-9]{64}$/) },
  (r) => api('releases/' + r.name + '/' + r.version + '?hash=' + r.hash),
)
tool('request_plan', 'Plan local verification without submitting', ref, (r) => api('plans', r))
tool('job_status', 'Inspect job', { job: id }, (r) => api('jobs/' + r.job))
await server.connect(new StdioServerTransport())
