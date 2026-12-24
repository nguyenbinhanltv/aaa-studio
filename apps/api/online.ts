// The Studio online that the projects of this computer go to, and whose account there is the user's own
// (docs/planning/project-online.md, AX14). Both stand in <AAA_HOME>/online.json, in no backup: after a restore the user shows
// anew whose account it is. No tool and no address of the API writes there: the account comes from the user's own yes
// (sending.ts), the site from tools/studio/connect.mjs. That one runs without packages, so nothing is imported but Node's.
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/** As the site tells it: the address is shortened there. */
export interface Account {
  id: string
  name: string
  email: string
}
interface Known {
  site: string
  account?: Account
  at: number
}

const file = (root: string) => join(root, 'online.json')
/** The beginning of a site's address. A project goes over https; without it only to this computer itself. */
function originOf(site: string) {
  const { protocol, hostname, origin } = new URL(site)
  if (protocol !== 'https:' && !(protocol === 'http:' && /^(?:127\.0\.0\.1|\[::1\]|(?:[^.]+\.)*localhost)$/.test(hostname))) throw Error(`A project is sent over https only, and ${site} is not such an address.`)
  return origin
}
function known(root: string): Known | undefined {
  try {
    const { site, account, at } = JSON.parse(readFileSync(file(root), 'utf8'))
    const whole = account && [account.id, account.name, account.email].every((v) => typeof v === 'string')
    return { site: originOf(site), at, ...(whole && { account: { id: account.id, name: account.name, email: account.email } }) }
  } catch {
    return undefined // none yet, or one that says nothing
  }
}
/** Whole or not at all. */
function write(root: string, now: Omit<Known, 'at'>) {
  mkdirSync(root, { recursive: true })
  const next = `${file(root)}.${randomUUID()}.tmp`
  try {
    writeFileSync(next, JSON.stringify({ ...now, at: Date.now() }), { mode: 0o600, flush: true })
    renameSync(next, file(root))
  } finally {
    rmSync(next, { force: true })
  }
}
/** The one of the package that connects agents to it, until this computer was connected with another. */
const packaged = () => originOf(JSON.parse(readFileSync(new URL('../../plugins/aaa-studio-online/.mcp.json', import.meta.url), 'utf8')).mcpServers['aaa-studio-online'].url)

export const siteOf = (root: string) => known(root)?.site ?? packaged()
export const accountOf = (root: string) => known(root)?.account
export const remember = (root: string, { id, name, email }: Account) => write(root, { site: siteOf(root), account: { id, name, email } })
/** An account belongs to one site: with another one it is forgotten. */
export function setSite(root: string, site: string) {
  const next = originOf(site)
  if (known(root)?.site !== next) write(root, { site: next })
}
/** Whose account it is. The site stays. */
export function forget(root: string) {
  const now = known(root)
  if (now?.account) write(root, { site: now.site })
}
