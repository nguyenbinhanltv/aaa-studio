import { client } from '../api/client.ts'
import { createHash, randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { mkdtempDisposableSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const api = client('worker'),
  worker = randomUUID()
async function run() {
  const task = await api('worker/claim', { worker })
  if (!task) return false
  const { job, attempt, token } = task
  const post = (path: string, body = {}) =>
    api('attempts/' + job + '/' + path, { worker, token, attempt, ...body })
  try {
    const { files } = await post('input')
    using dir = mkdtempDisposableSync(join(tmpdir(), 'aaa-verify-'))
    const report = []
    for (const file of files) {
      const data = Buffer.from(file.base64, 'base64')
      report.push({
        name: file.name,
        hash: createHash('sha256').update(data).digest('hex'),
        bytes: data.length,
      })
      if ((await post('heartbeat')).status === 'cancelling') {
        await post('cancel')
        return true
      }
    }
    const target = join(dir.path, 'report.json')
    writeFileSync(target, JSON.stringify(report), { flag: 'wx' })
    await post('complete', { report: JSON.parse(readFileSync(target, 'utf8')) })
  } catch (error) {
    await post('fail').catch(() => {})
    throw error
  }
  return true
}
do {
  if (!(await run()) && !process.argv.includes('--once')) await wait(1500)
} while (!process.argv.includes('--once'))
