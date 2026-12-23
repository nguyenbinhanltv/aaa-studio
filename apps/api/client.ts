import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { validId } from './registry.ts'
export const port = () =>
  z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .parse(process.env.AAA_PORT || 47831)
// MCP and the worker name their project in AAA_PROJECT; there is no default project. The id is checked by the registry's
// rule (registry.ts); whether the API opened it shows when its session key is read.
export function project() {
  const selected = process.env.AAA_PROJECT
  if (!validId(selected))
    throw new Error('Choose a project before running MCP or a worker: set AAA_PROJECT=<project id>, for example export AAA_PROJECT="my-game" (PowerShell: $env:AAA_PROJECT="my-game")')
  return selected
}
/** Whose key: the user's, an agent's that looks, an agent's that also changes what the user lets it (changes.ts), and the
 *  worker's. */
export type Role = 'owner' | 'read' | 'agent' | 'worker'
export function keyPath(
  role: Role,
  p = project(),
  root = process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local'),
) {
  return join(root, 'sessions', p, role + '.key')
}
function sessionKey(role: Role, p: string) {
  try {
    return readFileSync(keyPath(role, p), 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
    const error = new Error(
      `There is no ${role} session key for the project "${p}". Run the local API (npm run local) and check that the project is open: an installed project, one created in the Studio, or one in AAA_PROJECTS.`,
    )
    throw Object.assign(error, { code: 'PROJECT_NOT_OPEN_IN_API' })
  }
}
export function client(role: Role, p = project(), secret = sessionKey(role, p), n = port()) {
  return async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch('http://127.0.0.1:' + n + '/studio-api/v1/projects/' + p + '/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        authorization: 'Bearer ' + secret,
        'content-type': 'application/json',
        'idempotency-key': randomUUID(),
        ...headers,
      },
      body: JSON.stringify(body),
      redirect: 'error',
      signal: AbortSignal.timeout(30000),
    })
    const data = await res.json()
    if (!res.ok) throw Object.assign(new Error(data.code), { said: data.message }) // the store's sentence, with the field that is wrong
    return data
  }
}
