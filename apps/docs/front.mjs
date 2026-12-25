// The pictures of the Studio's screens belong to the package that brings the front page: the folder `media` beside its page.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PACKAGES = fileURLToPath(new URL('../../projects', import.meta.url))
const page = (existsSync(PACKAGES) ? readdirSync(PACKAGES) : []).flatMap((id) => {
  const file = join(PACKAGES, id, 'project.json')
  const { front } = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  return front ? [join(PACKAGES, id, front)] : []
})[0]
export const MEDIA = page && join(dirname(page), 'media')
