import type { APIRoute } from 'astro'
import { list } from '../llms'

export const GET: APIRoute = async ({ site }) => new Response(await list(site?.origin))
