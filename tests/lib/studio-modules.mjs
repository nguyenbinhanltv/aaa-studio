// The Studio's own modules in Node, for a test without a browser: import this, then `await import()` the module.
//   - they import each other as Vite allows: without an extension (`./dom` is dom.ts) or by the folder (`../lang` is
//     lang/index.ts);
//   - they speak Vietnamese, as every page a test opens does (vietnamese.mjs), with the words vite.config.ts gives a page
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'

globalThis.studioWords = Object.assign({}, ...Object.values(JSON.parse(readFileSync(new URL('../../apps/studio/lang/vi.json', import.meta.url), 'utf8'))))
registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx)
    } catch (e) {
      if (spec.startsWith('.') && !/\.[a-z]+$/.test(spec)) return next(spec + (e.code === 'ERR_UNSUPPORTED_DIR_IMPORT' ? '/index.ts' : '.ts'), ctx)
      throw e
    }
  },
})
