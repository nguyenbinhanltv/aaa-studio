// The public documents at /docs (docs/development/docs-site.md). A package of its own: Astro needs Vite 8, the Studio is on
// Vite 7, and nothing here is imported by the Studio.
//   AAA_SITE   the public address, an origin such as https://studio.example; without one the pages name no address
//   DOCS_OUT   where the build goes; default work/docs-site
import { existsSync } from 'node:fs'
import sitemap from '@astrojs/sitemap'
import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'
import { codeDark, codeLight } from './src/styles/code.mjs'
import { MEDIA } from './front.mjs'
import { sidebar } from './nav.mjs'
import { searchIndex } from './search-index.mjs'

process.env.ASTRO_TELEMETRY_DISABLED = '1'
const bare = (url) => url.replace(/\/$/, '')
const here = (path) => new URL(path, import.meta.url)
/** A page that is written in Vietnamese, not the English one shown at its address. */
const translated = (path) => existsSync(here(`src/content${path.replace(/\/$/, '')}.mdx`)) || path === '/docs/vi'

const hashed = { assetFileNames: '_a/[name]-[hash:8][extname]' }

export default defineConfig({
  site: process.env.AAA_SITE || undefined,
  base: '/docs',
  outDir: process.env.DOCS_OUT || '../../work/docs-site',
  cacheDir: './.astro/cache',
  trailingSlash: 'never',
  // Pictures are made at the size they are shown in: nothing to work out here.
  image: { service: { entrypoint: 'astro/assets/services/noop' } },
  build: { format: 'directory', assets: '_a' },
  // name-XXXXXXXX.ext, as the Studio's own build writes them: apps/host/files.ts lets a browser keep those for good.
  // The styles and fonts come out of the build of the pages, the scripts out of the one for the browser.
  vite: { resolve: { alias: { '@front': MEDIA } }, server: { fs: { allow: ['../..'] } }, build: { rollupOptions: { output: hashed } }, environments: { client: { build: { rollupOptions: { output: { ...hashed, entryFileNames: '_a/js-[hash:8].js', chunkFileNames: '_a/js-[hash:8].js' } } } } } },
  integrations: [
    starlight({
      title: 'AAA Studio Docs',
      defaultLocale: 'root',
      locales: { root: { label: 'English', lang: 'en' }, vi: { label: 'Tiếng Việt', lang: 'vi' } },
      favicon: '/favicon.svg',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/nguyenbinhanltv/aaa-studio' }],
      editLink: { baseUrl: 'https://github.com/nguyenbinhanltv/aaa-studio/edit/main/apps/docs/' },
      customCss: ['@fontsource-variable/geist/wght.css', '@fontsource-variable/geist-mono/wght.css', './src/styles/theme.css'],
      expressiveCode: {
        themes: [codeDark, codeLight],
        styleOverrides: { borderRadius: 'var(--radius)', borderColor: 'var(--border)', codeFontFamily: 'var(--sl-font-mono)', frames: { shadowColor: 'transparent' } },
      },
      // Its own index is made by search-index.mjs, which knows Vietnamese.
      pagefind: false,
      components: {
        Search: './src/components/Search.astro',
        SiteTitle: './src/components/SiteTitle.astro',
        PageTitle: './src/components/PageTitle.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeSelect.astro',
      },
      routeMiddleware: './src/route.ts',
      sidebar,
    }),
    sitemap({
      filter: (page) => {
        const path = new URL(page).pathname
        return !path.startsWith('/docs/vi') || translated(path)
      },
      i18n: { defaultLocale: 'en', locales: { en: 'en', vi: 'vi' } },
      // The first page is /docs, as its canonical link says, not /docs/.
      serialize: (page) => ({ ...page, url: bare(page.url), links: page.links?.map((l) => ({ ...l, url: bare(l.url) })) }),
    }),
    searchIndex(),
  ],
})
