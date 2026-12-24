// Loaded into a server under test (NODE_OPTIONS, with NIGHT_FLAG): its night and its longest wait, made short. The night's
// work (apps/host/nightly.ts) is done each time the file NIGHT_FLAG is put there; what waits half an hour waits three seconds.
import { existsSync, rmSync } from 'node:fs'

const { setTimeout: wait, setInterval: every, Date: Time } = globalThis, flag = process.env.NIGHT_FLAG
if (flag) {
  const later = (work, ms, ...a) => wait(work, ms === 1_800_000 ? 3000 : ms, ...a)
  globalThis.setTimeout = Object.defineProperties(later, Object.getOwnPropertyDescriptors(wait))
  let nights = 0
  globalThis.setInterval = (work, ms, ...a) => {
    if (ms !== 60_000) return every(work, ms, ...a)
    return every(() => {
      if (!existsSync(flag)) return
      rmSync(flag)
      const at = Time.now() + ++nights * 86_400_000
      globalThis.Date = class extends Time {
        constructor(...v) { super(...(v.length ? v : [at])) }
        static now() { return at }
      }
      try {
        work(...a)
      } finally {
        globalThis.Date = Time
      }
    }, 200)
  }
}
