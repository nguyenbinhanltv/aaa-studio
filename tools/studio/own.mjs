// A Studio nobody sees, for a picture when the user's does not run: this checkout's page on a free port of this computer,
// with the same store (AAA_HOME, AAA_PORT). tools/studio/look.mjs opens one for a single look; the agents' tools
// (apps/mcp/studio.ts) start this file, are told the address, and it ends with them.
import { createServer } from 'node:net'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../../', import.meta.url))
/** A package of the Studio, or what to do when it is not there. */
export const needed = (name) =>
  import(name).catch((e) => {
    throw e.code === 'ERR_MODULE_NOT_FOUND' ? Error(`The Studio's packages are not installed. Run "npm ci" in ${root}`) : e
  })
const free = () =>
  new Promise((done, no) => {
    const s = createServer().once('error', no).listen(0, '127.0.0.1', () => {
      const { port } = s.address()
      s.close(() => done(port))
    })
  })

/** Its address, and how to end it. */
export async function ownStudio() {
  const { createServer: vite } = await needed('vite')
  process.chdir(root) // vite.config.ts names its files from there
  const port = await free()
  // Its prepared packages are its own: the user may start theirs meanwhile.
  const s = await vite({ cacheDir: `node_modules/.vite/${basename(root)}-own`, logLevel: 'error', clearScreen: false, server: { host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null, open: false } })
  await s.listen()
  return { at: `http://127.0.0.1:${port}`, close: () => s.close() }
}

if (import.meta.main) {
  // Whoever started it is gone, however that ended.
  process.once('disconnect', () => process.exit(0))
  try {
    const { at } = await ownStudio()
    process.send ? process.send(at) : console.log(at)
  } catch (e) {
    console.error(e.message)
    process.exit(1)
  }
}
