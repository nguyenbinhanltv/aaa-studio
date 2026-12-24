// The agents' own Studio on this computer, for a picture when the user's does not run (tools/studio/own.mjs). It is started
// with the first picture and stays for the next ones, which come much sooner then. It ends with this program, or some minutes
// after the last picture. The user never sees it, and nothing is saved through it.
import { spawn, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { Refused } from './reach.ts'

const OWN = fileURLToPath(new URL('../../tools/studio/own.mjs', import.meta.url))
const IDLE = 5 * 60_000
const START = 25_000

let child: ChildProcess | undefined
let at: Promise<string> | undefined
let idle: NodeJS.Timeout | undefined

/** Its address; one start for all pictures that wait for it. */
export function ownStudio() {
  clearTimeout(idle)
  idle = setTimeout(stopStudio, IDLE).unref()
  return (at ??= new Promise<string>((done, fail) => {
    // The channel is the string between the two: it ends when this program does, however it ends.
    const c = (child = spawn(process.execPath, [OWN], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true }))
    let wrote = ''
    const no = (why: string) => fail(new Refused(`No Studio runs, and none could be started for the picture. ${why}`))
    const late = setTimeout(() => (stopStudio(), no('It took too long: the computer is busy. Try again.')), START).unref()
    c.stderr!.on('data', (d) => (wrote = (wrote + d).slice(-600)))
    c.once('message', (address) => (clearTimeout(late), done(String(address))))
    c.once('error', (e) => no(e.message))
    c.once('close', () => {
      if (child === c) child = at = undefined
      no(wrote.trim())
    })
    c.unref()
    c.channel?.unref()
    ;(c.stderr as unknown as { unref(): void }).unref()
  }))
}
export function stopStudio() {
  clearTimeout(idle)
  if (child?.connected) child.disconnect()
  child = at = undefined
}
