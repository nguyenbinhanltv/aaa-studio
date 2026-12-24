import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { CODES, WORKSHOP_CODES, failureOf, refusalOf, workshopRefusal } from '../faults.ts'
import { Fault } from '../db.ts'

const root = join(import.meta.dirname, '../../..')
const read = (dir: string) =>
  readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && /\.(ts|mjs)$/.test(e.name) && !['faults.ts', 'api-doc.mjs'].includes(e.name) && !/node_modules|\/(tests|routes)$/.test(e.parentPath))
    .map((e) => readFileSync(join(e.parentPath, e.name), 'utf8'))
    .join('\n')

test('every code is used, says what happened and what to do, and has the status of a refusal', () => {
  // The table of addresses and the page written from it name the codes that others throw.
  const code = ['apps/api', 'apps/host', 'pipelines/avatar', 'tools'].map(read).join('\n')
  // failureOf itself says BAD_INPUT, from the error of a schema.
  assert.deepEqual([...CODES, ...WORKSHOP_CODES].filter((c) => !new RegExp(`\\b${c}\\b`).test(code)), ['BAD_INPUT'], 'codes used nowhere')
  for (const c of [...CODES.map((c) => refusalOf(c)), ...WORKSHOP_CODES.map((c) => workshopRefusal(c)!)]) {
    assert.ok(c.status >= 400 && c.status < 600, c.message)
    for (const s of [c.message, c.hint]) assert.match(s, /^[A-Zn"{].*[.}]$/s, s)
  }
})

test('an error is told by its code; one nobody listed is not', () => {
  assert.deepEqual([new Fault('STALE_BASE').status, failureOf(new Fault('STALE_BASE'))?.code], [412, 'STALE_BASE'])
  const wrong = z.object({ rev: z.number() }).safeParse({ rev: 'x' }).error
  const f = failureOf(wrong)!
  assert.deepEqual([f.code, f.status, f.fields], ['BAD_INPUT', 422, [['rev']]])
  assert.match(f.message, /rev: /)
  assert.equal(failureOf(Object.assign(Error('full'), { code: 'ENOSPC' }))?.code, 'DISK_FULL')
  assert.equal(failureOf(Object.assign(Error('There is no key.'), { code: 'PROJECT_NOT_OPEN_IN_API' }))?.message, 'There is no key.')
  // PostgreSQL's: a deadlock, a wait that took too long, a server that stops, a full disk; and one that is a mistake of ours.
  assert.deepEqual(['40P01', '55P03', '57P01', 'ECONNREFUSED', '53100', '22021', '42P01'].map((code) => failureOf(Object.assign(Error('pg'), { code }))?.code), ['BUSY', 'BUSY', 'BUSY', 'BUSY', 'DISK_FULL', 'BAD_INPUT', undefined])
  assert.equal(failureOf(Error('constructor')), undefined)
  assert.equal(failureOf(new TypeError('x is not a function')), undefined)
})
