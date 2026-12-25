// The search index (Pagefind), made from the finished pages: one for each language, read by src/components/Search.astro.
// Pagefind finds "hoạt ảnh" for "hoat anh", but takes "đ" for a letter of its own, so "khung trung don" missed "khung trúng
// đòn". Here every đ is indexed as ḍ, which it does know as a kind of d. No Vietnamese word has a ḍ, so the search box turns
// it back before it shows a result. The pages themselves are not touched.
import { readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { close, createIndex } from 'pagefind'

export const searchIndex = () => ({
  name: 'search-index',
  hooks: {
    'astro:build:done': async ({ dir, logger }) => {
      const out = fileURLToPath(dir)
      const { index, errors } = await createIndex({ forceLanguage: undefined })
      if (!index) throw Error(errors.join('\n'))
      let pages = 0
      for (const file of readdirSync(out, { recursive: true, encoding: 'utf8' })) {
        if (!file.endsWith('.html')) continue
        const html = readFileSync(join(out, file), 'utf8')
        if (!html.includes('data-pagefind-body')) continue
        const url = '/docs/' + relative(out, join(out, file)).split(sep).join('/')
        const content = html.replaceAll('đ', 'ḍ').replaceAll('Đ', 'Ḍ')
        const added = await index.addHTMLFile({ url: url.replace(/\/index\.html$/, ''), content })
        if (added.errors.length) throw Error(file + ': ' + added.errors.join('\n'))
        pages++
      }
      await index.writeFiles({ outputPath: join(out, 'pagefind') })
      await close()
      // The ready-made search pages of Pagefind, which this site does not use.
      for (const f of readdirSync(join(out, 'pagefind'))) if (/^pagefind-(ui|modular-ui|component-ui|highlight)/.test(f)) rmSync(join(out, 'pagefind', f))
      logger.info(`${pages} pages to search`)
    },
  },
})
