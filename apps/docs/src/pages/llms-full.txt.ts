import type { APIRoute } from 'astro'
import { whole } from '../llms'

export const GET: APIRoute = async ({ site }) => new Response(await whole(site?.origin, true))
