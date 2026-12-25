import type { APIRoute, GetStaticPaths } from 'astro'

// The JSON Schemas for editors and validators: /docs/schemas/project.schema.json. They carry their own address when the site has one.
const files = import.meta.glob<object>('../../schemas/*.schema.json', { eager: true, import: 'default' })
export const getStaticPaths = (() => Object.entries(files).map(([path, schema]) => ({ params: { name: path.split('/').pop()!.replace('.schema.json', '') }, props: { schema } }))) satisfies GetStaticPaths
export const GET: APIRoute<{ schema: object }> = ({ props, params, site }) => {
  const { $schema, ...rest } = props.schema as { $schema: string }
  return new Response(JSON.stringify({ $schema, ...(site && { $id: `${site.origin}/docs/schemas/${params.name}.schema.json` }), ...rest }, null, 2) + '\n')
}
