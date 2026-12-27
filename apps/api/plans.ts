// What an account of a hosted Studio may hold: the user's numbers (docs/planning/hosted-accounts.md, "Free and Premium"),
// and nowhere else in the code. Only the server asks: a Studio on a person's own computer has no limits.
const MB = 1e6, GB = 1e9, DAY = 24 * 3600 * 1000

export interface Plan {
  projects: number
  /** Every file a row names, older versions too. */
  storage: number
  /** One call's body. */
  file: number
  characters: number
  /** Older revisions of the working document: the newest so many, or those of so long. */
  history: { last: number } | { days: number }
  /** How long a deleted model or character, or a motion that was taken out, can be brought back, in days. */
  bin: number
  /** Calls of the account's programs on one day (programs.ts), and the keys it may have for them. */
  calls: number
  keys: number
  /** Links to look at a project, all of them together; and people who may edit one with its owner (sharing.ts). */
  links: number
  members: number
}
export const PLANS = {
  free: { projects: 2, storage: 500 * MB, file: 25 * MB, characters: 1, history: { last: 10 }, bin: 7, calls: 300, keys: 1, links: 1, members: 0 },
  premium: { projects: 30, storage: 10 * GB, file: 90 * MB, characters: 20, history: { days: 90 }, bin: 30, calls: 5000, keys: 5, links: 100, members: 5 },
} satisfies Record<string, Plan>
/** The owner of the server is held to nothing, and nothing of theirs is tidied away. */
export type PlanName = keyof typeof PLANS | 'owner'
export const planOf = (name: PlanName): Plan | undefined => (name === 'owner' ? undefined : PLANS[name])

/** After its end Premium's limits stay for so many days, and until then nothing of its longer history is taken away. */
export const GRACE = 14
export const graced = (end: Date) => new Date(+end + GRACE * DAY)
/** Premium to try, once, in days. */
export const TRIAL = 14
/** For both, when somebody an account brought along has saved a project; and how often one account gets it. */
export const REFERRAL = { months: 1, most: 6 }
/** What the server's disk has room for, all of them full ("How many accounts"): so many large ones, which are Premium or
 *  still hold what they made then, among so many in all. The owner's is one of the large, an open invitation one of all. */
export const PLACES = { large: 10, all: 60 }
/** What a code can be made for: months of Premium or so many percent off its price, at most so many people, so many days to
 *  use it. */
export const CODES = { months: [1, 3, 6, 12], percent: [10, 20, 30, 50, 90], uses: 50, days: [30, 90, 365] }
/** Premium's price in đồng, paid ahead, by the months it is for. An order can be paid for so many minutes, and an account
 *  makes at most so many on a day. */
export const PRICE: Record<number, number> = { 1: 99_000, 12: 990_000 }
export const ORDER = { minutes: 60, day: 20 }
export const isLarge = (plan: PlanName, bytes: number) => plan !== 'free' || bytes > PLANS.free.storage * OVER
/** A full account can still save its document, so that it can be emptied: a small step may go a tenth over. */
export const SMALL = 2 * MB
export const OVER = 1.1
/** Files taken away stay in the file store for 30 days, up to this part of the storage; then the oldest go first. */
export const REMOVED = 0.5
/** From here on the account page says that it is filling up. */
export const NEARLY = 0.8
/** Calls of one account's programs in a minute, whatever its plan: nobody works that fast, only a loop that went wrong. */
export const A_MINUTE = 120
/** How long a key can live, in days. */
export const LIVES = [30, 90, 365]
/** How long a link to look can live, in days, and what is read through one on a day at most. */
export const LINKS = { days: [7, 30, 90, 365], bytes: 3 * GB }
export const days = (n: number) => n * DAY
