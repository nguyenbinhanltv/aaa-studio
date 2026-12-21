import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { homedir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
export const port = () =>
  z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .parse(process.env.AAA_PORT || 47831)
export function project() {
  const selected = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/).safeParse(process.env.AAA_PROJECT)
  if (!selected.success) throw new Error('Chọn dự án trước khi chạy MCP hoặc worker. Ví dụ $env:AAA_PROJECT="studio-demo"')
  return selected.data
}
export type Role = 'owner' | 'read' | 'worker'
export function keyPath(
  role: Role,
  p = project(),
  root = process.env.AAA_HOME || join(process.env.LOCALAPPDATA || homedir(), 'AAAStudio', 'local'),
) {
  return join(root, 'sessions', p, role + '.key')
}
export function client(
  role: Role,
  p = project(),
  secret = readFileSync(keyPath(role, p), 'utf8'),
  n = port(),
) {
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
    if (!res.ok) throw new Error(data.code)
    return data
  }
}
