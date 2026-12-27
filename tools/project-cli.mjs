// The one way a command-line tool picks its project (docs/architecture/local.md#projects): --project <id>, or
// AAA_PROJECT, checked by the project registry (apps/api/registry.ts) like every server route. There is no hidden
// default project. A tool written before projects may keep one documented fallback, `fallback: 'legacy'`: the package
// whose project.json says "legacy": true, and it says on stderr which project it took and how to name another.
//   const { id, base, args } = cliProject({ tool: 'capture', needs: ['practice'] })
//   id     the project's id            base  projects/<id> (installed packages only)
//   args   the arguments without --project <id>, so positional arguments keep their places
//   out(…) a write path under work/<id>/ unless the caller gave one
import { join } from 'node:path'
import { CAPABILITIES, homeDir, localProjectsAt, repoPackages, resolveProject } from '../apps/api/registry.ts'

export class ProjectChoiceError extends Error {}

/** Take `--project <id>` (or `--project=<id>`) out of the arguments. */
export function projectArg(args = process.argv.slice(2)) {
  const rest = [...args]
  const at = rest.findIndex((a) => a === '--project' || a.startsWith('--project='))
  if (at < 0) return { id: undefined, rest }
  const [flag] = rest.splice(at, 1)
  const id = flag.includes('=') ? flag.slice('--project='.length) : rest.splice(at, 1)[0]
  if (!id || id.startsWith('--')) throw new ProjectChoiceError('--project needs a project id')
  return { id, rest }
}

/**
 * @param {{ tool?: string, args?: string[], env?: Record<string, string|undefined>, needs?: string[],
 *           fallback?: 'none'|'legacy', local?: boolean, quiet?: boolean }} [o]
 *   needs     capabilities the project must declare in project.json (e.g. ['practice'])
 *   local     also accept a project made in this editor (local-<uuid>); otherwise installed packages only
 */
export function cliProject(o = {}) {
  const { tool = 'tool', env = process.env, needs = [], fallback = 'none', local = false, quiet = false } = o
  for (const c of needs) if (!Object.hasOwn(CAPABILITIES, c)) throw Error('unknown capability ' + c)
  const scan = repoPackages(false) // a broken catalogue is what some of these tools repair
  const { id: given, rest } = projectArg(o.args ?? process.argv.slice(2))
  let id = given ?? env.AAA_PROJECT
  let source = given ? '--project' : 'AAA_PROJECT'
  const choices = () => scan.packages.map((p) => p.id).join(', ') || 'none installed'
  if (!id) {
    const legacy = scan.packages.find((p) => p.legacy)
    if (fallback !== 'legacy' || !legacy)
      throw new ProjectChoiceError(`${tool}: name a project with --project <id> or AAA_PROJECT (installed: ${choices()})`)
    id = legacy.id
    source = 'legacy default'
  }
  const decision = resolveProject(id, {
    scan,
    env,
    listed: false,
    locals: () => (local ? localProjectsAt(join(homeDir(env), 'studio.sqlite')) : []),
  })
  if (decision.status !== 'available' || (decision.kind === 'local' && !local))
    throw new ProjectChoiceError(
      `${tool}: project "${id}" (${source}): ${decision.status === 'available' ? 'not an installed package' : decision.code + ' ' + decision.message} (installed: ${choices()})`,
    )
  const missing = needs.filter((c) => !decision.capabilities.includes(c))
  if (missing.length)
    throw new ProjectChoiceError(`${tool}: project "${id}" does not declare ${missing.map((c) => `"${c}"`).join(', ')} in project.json`)
  if (source === 'legacy default' && !quiet)
    console.error(`${tool}: project ${id} (the legacy package; pass --project <id> for another)`)
  const pack = scan.packages.find((p) => p.id === id)
  return {
    id,
    source,
    package: pack,
    kind: decision.kind,
    base: pack ? 'projects/' + id : undefined,
    args: rest,
    /** A write path: the caller's own, or work/<id>/<name>. */
    out: (given, name) => given || join('work', id, name),
  }
}

/** Run a command line's main with a readable message instead of a stack for a wrong or missing project. */
export function orExit(fn) {
  try {
    return fn()
  } catch (e) {
    if (!(e instanceof ProjectChoiceError)) throw e
    console.error(e.message)
    process.exit(2)
  }
}
