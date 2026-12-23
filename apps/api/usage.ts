// What an account of the server holds, and what it may (plans.ts). Counted from the rows when it is asked, so there is no
// second number that could be wrong; and checked at the end of every transaction that writes, so no route can forget it.
import { Fault, type Store, type Tx } from './db.ts'
import { planFor } from './people.ts'
import { OVER, planOf, SMALL, type Plan } from './plans.ts'

export interface Use {
  /** Files that rows name: models and documents in every version, and the workshop's. A file stands once in a project. */
  bytes: number
  projects: number
  characters: number
}
export const use = async (t: Tx) =>
  (await t.get(`select (select coalesce(sum(bytes),0) from blobs)::bigint + (select coalesce(sum(bytes),0) from (select project,hash,bytes from character_files union select project,hash,bytes from motions) f)::bigint bytes,
    (select count(*) from editor_projects) projects, (select count(*) from characters where trashed is null) characters`)) as Use

/** For ServerStore.guard: refuses what makes an account larger than its plan. Whoever is above a limit already, because
 *  Premium ended, can read and delete, and not add. An id that is no person's has no plan. */
export const guardOf = (account: string) => async (t: Tx) => {
  const name = await planFor(t, account), plan = name && planOf(name)
  if (!plan) return
  const was = await use(t)
  return async (after: Tx) => within(plan, was, await use(after))
}
export function within(plan: Plan, was: Use, now: Use) {
  const more = now.bytes - was.bytes
  if (now.projects > plan.projects && now.projects > was.projects) throw new Fault('PLAN_PROJECTS')
  if (now.characters > plan.characters && now.characters > was.characters) throw new Fault('PLAN_CHARACTERS')
  if (more > 0 && now.bytes > plan.storage * (more <= SMALL ? OVER : 1)) throw new Fault('PLAN_STORAGE')
}
export const useOf = (s: Store) => s.look(use)
