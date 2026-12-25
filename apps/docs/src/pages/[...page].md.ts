import type { APIRoute, GetStaticPaths } from 'astro'
import { getCollection } from 'astro:content'
import { markdownOf, type Page } from '../markdown'

// Every page once more as Markdown: /docs/start/quickstart.md.
export const getStaticPaths = (async () => (await getCollection('docs')).map((entry) => ({ params: { page: entry.id === 'vi' ? 'vi/index' : entry.id }, props: { entry } }))) satisfies GetStaticPaths
export const GET: APIRoute<{ entry: Page }> = ({ props, site }) => new Response(markdownOf(props.entry, site?.origin))
