import { existsSync, readFileSync, readdirSync } from 'node:fs'
import type { Plugin } from 'vite'
import type { Project } from '../packages/project-api'

// The host discovers trusted source packages at build time, never from a browser path or AAA_HOME.
export function installedProjects(skip: boolean): Project[] {
  if (skip || !existsSync('projects')) return []
  const packages = readdirSync('projects', { withFileTypes: true }).flatMap((dir) => {
    const id = dir.name
    const base = 'projects/' + id
    if (!dir.isDirectory() || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) || !existsSync(base + '/project.json'))
      return []
    const meta = JSON.parse(readFileSync(base + '/project.json', 'utf8'))
    if (!meta.integration) return []
    if (
      ['home', 'editor', '__proto__', 'prototype', 'constructor'].includes(id) ||
      id.startsWith('local-') ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(id) ||
      meta.id !== id ||
      meta.entry !== '/' + base + '/index.html' ||
      meta.integration !== 'studio/index.ts' ||
      typeof meta.name !== 'string' ||
      !existsSync(base + '/studio/index.ts')
    )
      throw Error('Invalid package ' + id)
    const catalog = base + '/catalog/assets.json'
    const assets = existsSync(catalog) ? JSON.parse(readFileSync(catalog, 'utf8')).assets?.length : undefined
    return [
      { id, name: meta.name, entry: meta.entry, legacy: meta.legacy === true, lightItem: meta.lightItem, assets },
    ]
  })
  if (packages.filter((p) => p.legacy).length > 1) throw Error('Multiple legacy packages')
  return packages
}

export function projectPackages(installed: Project[]): Plugin {
  const registry = installed
    .map(
      ({ id }) =>
        JSON.stringify(id) + ':()=>import("/projects/' + id + '/studio/index.ts").then(m=>m.integration)',
    )
    .join(',')
  return {
    name: 'studio-packages',
    enforce: 'pre',
    transform(code, id) {
      if (id.replaceAll('\\', '/').endsWith('/apps/studio/project/installed.ts'))
        return code.replace('/* package loaders */', registry)
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (installed.some((p) => ctx.filename.replaceAll('\\', '/').endsWith(p.entry)))
          return html.replace(
            '<!-- studio entry -->',
            '<script type="module" src="/apps/studio/boot.ts"></script>',
          )
        return html
      },
    },
  }
}
