// A motion file in the inbox as give_motion names it, "dance.fbx" or "dance.fbx:Take 2". The API takes a .vrma; of the other
// kinds one is made beside the file for the length of the call (tools/motion/vrma.mjs), so on this computer only: a hosted Studio
// has no inbox, and hears of none of this.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inInbox, VRMA, type Giving } from '../api/giving.ts'
import { ask, refuse, Refused } from './reach.ts'

const MAKE = fileURLToPath(new URL('../../tools/motion/vrma.mjs', import.meta.url))
/** An agent's program waits a minute for a tool. */
const PATIENCE = 45_000
const KINDS = inInbox('vrma|fbx|glb|gltf')
const parts = (motion: string) => /^([^:]*)(?::(.+))?$/s.exec(motion)
export const isMotionFile = (motion: string) => KINDS.test(parts(motion)?.[1] ?? '')

/** What the file says of its maker, where the user did not say. */
type Rights = NonNullable<Giving['rights']>
const known = (rights: Rights, credit: Partial<Rights>): Rights => {
  const of = (k: keyof Rights) => (/^not stated\.?$/i.test(rights[k]) && credit[k]) || rights[k]
  return { author: of('author'), source: of('source'), licence: of('licence') }
}
function made(file: string, out: string, clip?: string): Promise<{ name: string; credit: Partial<Rights> }> {
  return new Promise((done, fail) => {
    const run = spawn(process.execPath, [MAKE, file, out, ...(clip ? ['--clip', clip] : [])], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: PATIENCE })
    let said = '', err = ''
    run.stdout.on('data', (d) => (said += d))
    run.stderr.on('data', (d) => (err = (err + d).slice(-2000)))
    run.once('error', fail)
    run.once('close', (code, signal) => {
      if (code === 0) return done(JSON.parse(said))
      if (code === 3) return fail(new Refused(`give_motion did nothing. ${err.trim()}`))
      if (signal) return fail(new Refused('The file was not read in time: the computer is busy, or the file is very large. Try once more, or ask the user to open it on the page Motion library.'))
      fail(Error(`tools/motion/vrma.mjs: ${err.trim()}`))
    })
  })
}
/** Calls `send` with a change that the API takes. */
export async function asVrma<T>(project: string, c: Giving, send: (c: Giving) => Promise<T>): Promise<T> {
  if (c.remove || !c.motion || !isMotionFile(c.motion)) return send(c)
  const { agents, inbox } = await ask('changes.read', project)
  if (!inbox.folder) throw new Refused('give_motion did nothing. A Studio online has no inbox: the user opens the file there themselves, on the page Motion library, and gives it to the character. You can give a motion of the library, or a "text".')
  const [, asked, clip] = parts(c.motion)!
  if (VRMA.test(asked)) return send({ ...c, motion: asked })
  if (agents !== 'edit') throw refuse('AGENTS_LOOK_ONLY')
  const file = inbox.files.find((f) => f.name.normalize() === asked.normalize())
  if (!file) throw refuse('NOT_IN_INBOX')
  if (file.tooLarge) throw refuse('BODY_LIMIT')
  const vrma = `${file.name.slice(0, 100)}.${randomUUID().slice(0, 8)}.vrma`
  try {
    const { name, credit } = await made(join(inbox.folder, file.name), join(inbox.folder, vrma), clip)
    return await send({ ...c, motion: vrma, name: c.name ?? name, rights: known(c.rights!, credit) })
  } finally {
    await rm(join(inbox.folder, vrma), { force: true })
  }
}
