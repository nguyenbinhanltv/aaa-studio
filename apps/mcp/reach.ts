// How the tools reach a Studio. The one on this computer answers through its local API (api.ts), a hosted one from inside
// itself (hosted.ts). A tool asks here and knows nothing of either: who calls it stands in the context of the call.
import { AsyncLocalStorage } from 'node:async_hooks'
import type { z } from 'zod'
import { refusalOf, type Code } from '../api/faults.ts'
import { STORE, WORKSHOP } from '../api/routes/index.ts'
import type { Receiving } from './receive.ts'

/** What an agent reads when a call did not go well: what happened, and what to do. */
export class Refused extends Error {}
export const refuse = (code: Code) => {
  const { message, hint } = refusalOf(code)
  return new Refused(`${message} ${hint} (${code})`)
}

export const ROWS = { ...STORE, ...WORKSHOP }
type Rows = typeof ROWS
export type RowName = keyof Rows
export type Answer<N extends RowName> = Rows[N]['answer'] extends z.ZodType ? z.output<Rows[N]['answer']> : Buffer
export interface Sent {
  params?: Record<string, string | number>
  query?: Record<string, string | number | undefined>
  body?: unknown
  /** The program that changes something. */
  by?: string
}
export interface Reach {
  /** Ask one address of the table by its name. */
  ask<N extends RowName>(name: N, project: string, o?: Sent): Promise<Answer<N>>
  /** What is open there. */
  here(): Promise<Answer<'index'>>
  /** The address of the Studio's page, for a link. */
  studio: string
  /** Which Studio it is, for the user may have two: "on this computer", or the address of a hosted one. */
  where: string
  /** What the windows show that the user opened to agents: what "here" means when they say it. */
  shown(by: string): Promise<string>
  /** The project that is meant when none is named, if the program was started for one. */
  project?: string
  /** The projects come from one person's account: what they made is meant before what came with the Studio. */
  account?: true
  /** What to tell the user when something should be changed and these tools may not. */
  lookOnly: string
  /** Before each call: refuses one too many. */
  count?(): Promise<void>
  /** Where a project can come from the user's computer (receive.ts). */
  receiving?: Receiving
}

const calling = new AsyncLocalStorage<Reach>()
export const within = <T>(reach: Reach, work: () => T) => calling.run(reach, work)
export function reached() {
  const reach = calling.getStore()
  if (!reach) throw Error('a tool was called without a Studio to ask')
  return reach
}
export const ask = <N extends RowName>(name: N, project: string, o?: Sent) => reached().ask(name, project, o)
export const here = () => reached().here()
