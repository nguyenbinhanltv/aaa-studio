// An invitation from the command line, for the one that nobody signed in can make: the owner's own (docs/operations/hosted.md).
//
//   AAA_DATABASE_URL=… AAA_ORIGIN=… node apps/api/invite.ts <for whom>                 a friend's
//   AAA_DATABASE_URL=… AAA_ORIGIN=… node apps/api/invite.ts <for whom> --owner [<id>]  the owner's; <id> is the account
//                                                                                      their work was moved to (move.ts)
import { parseArgs } from 'node:util'
import { connect } from './postgres.ts'
import { People } from './people.ts'

const { positionals: [note, account], values: { owner } } = parseArgs({ allowPositionals: true, options: { owner: { type: 'boolean' } } })
const { AAA_DATABASE_URL: url, AAA_ORIGIN: origin } = process.env
if (!note || (account && !owner) || !url || !origin) throw Error('AAA_DATABASE_URL=… AAA_ORIGIN=… node apps/api/invite.ts <for whom> [--owner [<account>]]')
const pool = connect(url)
try {
  const code = await new People(pool).invite({ note, ...(owner && { role: 'owner', account }) })
  if (!code) throw Error('The server has no room for one more account (PLACES in apps/api/plans.ts)')
  console.log(`${origin}/sign-in?invite=${code}`)
} finally {
  await pool.end()
}
