// How a person proves who they are: Google or GitHub, by Better Auth (docs/planning/hosted-accounts.md, "Accounts and
// sign-in"). It has no password and no e-mail to send. Its own addresses are not open to the page: the server calls it
// (apps/host/people.ts), and only the way back from Google and GitHub is an address.
//
//   Who comes in     whoever has an account, and whoever brings a good invitation. A sign-in without one makes nothing.
//   Two identities   are one person only when the second is added by somebody signed in with the first. The same e-mail
//                    address proves nothing: a sign-in with it is refused.
//   What is kept     name, address, picture's address, and which identity it was. Not the keys Google and GitHub give, not
//                    the person's Internet address.
//
// It is also the OAuth server for the programs a person connects at /mcp (docs/planning/hosted-accounts.md, H7): Claude,
// Codex. A program is known by the address where it describes itself (a client ID metadata document); none can register
// here, and none has a secret. Its token opens /mcp alone, for an hour; the one that renews it, for 30 days without use. It asks
// for one thing, "projects": which of them, and whether it may edit, the person says on /connect (programs.ts keeps it).
import { betterAuth, type BetterAuthPlugin } from 'better-auth'
import { APIError } from 'better-auth/api'
import { cimd } from '@better-auth/cimd'
import { fetchClientMetadataResource } from '@better-auth/cimd/node'
import { mcp } from '@better-auth/mcp'
import { randomUUID } from 'node:crypto'
import pg from 'pg'
import type { Account } from './account.ts'
import { Orders } from './orders.ts'
import { Payos, payosOf, type PayosAt } from './payos.ts'
import { People } from './people.ts'
import { Premium } from './premium.ts'
import { Deliveries } from './deliveries.ts'
import { Programs } from './programs.ts'
import { Sharing } from './sharing.ts'

export const PROVIDERS = ['google', 'github'] as const
export type Provider = (typeof PROVIDERS)[number]
const COOKIE = '__Host-studio'
export const INVITE_COOKIE = COOKIE + '.invite'
export const cookieOf = (headers: Headers | undefined | null, name: string) =>
  headers?.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(name + '='))?.slice(name.length + 1)

export interface SignInAt {
  origin: string
  secret: string
  google?: { clientId: string; clientSecret: string }
  github?: { clientId: string; clientSecret: string }
  /** Without it nothing is sold. */
  payos?: PayosAt
}
/** What the environment says of it; undefined when nothing does: the Studio is then behind a login of somebody else's. */
export function signInOf(origin: string, env = process.env): SignInAt | undefined {
  if (!env.AAA_AUTH_SECRET) return
  if (env.AAA_AUTH_SECRET.length < 32) throw Error('AAA_AUTH_SECRET is shorter than 32 characters')
  const of = (name: string) => {
    const [clientId, clientSecret] = [env[`AAA_${name}_ID`], env[`AAA_${name}_SECRET`]]
    if (!clientId !== !clientSecret) throw Error(`AAA_${name}_ID and AAA_${name}_SECRET belong together`)
    return clientId && clientSecret ? { clientId, clientSecret } : undefined
  }
  const google = of('GOOGLE'), github = of('GITHUB')
  if (!google && !github) throw Error('AAA_AUTH_SECRET is set, but neither AAA_GOOGLE_ID nor AAA_GITHUB_ID')
  return { origin, secret: env.AAA_AUTH_SECRET, google, github, payos: payosOf(env) }
}

const times = { createdAt: 'created_at', updatedAt: 'updated_at' }
const noKeys = async <T extends object>(identity: T) => ({ data: { ...identity, accessToken: null, refreshToken: null, idToken: null } })
const no = (code: string) => new APIError('FORBIDDEN', { code, message: code })

const TABLES: Record<string, string> = { oauthClient: 'clients', oauthResource: 'resources', oauthClientResource: 'client_resources', oauthConsent: 'consents', oauthRefreshToken: 'refresh_tokens', oauthAccessToken: 'access_tokens', oauthClientAssertion: 'assertions' }
/** The OAuth server's tables with our names: clientId is client_id. */
function named<P extends BetterAuthPlugin>(plugin: P): P {
  for (const [model, table] of Object.entries(plugin.schema ?? {})) {
    if (!TABLES[model]) throw Error('The sign-in library has a table this server does not know: ' + model)
    table.modelName = TABLES[model]
    for (const [name, field] of Object.entries(table.fields)) field.fieldName = name.replace(/[A-Z]+/g, (c) => '_' + c.toLowerCase())
  }
  return plugin
}

/** `pool`: signed in as studio_app. */
export function signIn(at: SignInAt, database: string) {
  // A pool of its own: the library names its tables without a schema.
  const pool = new pg.Pool({ connectionString: database, max: 5, options: '-c search_path=people', application_name: 'aaa-studio-sign-in', connectionTimeoutMillis: 10000, statement_timeout: 10000 })
  pool.on('error', (e) => console.error('postgres: an idle connection ended: ' + e.message))
  const people = new People(pool)
  // Another for the programs, so that a flood of wrong keys keeps nobody from signing in.
  const theirs = new pg.Pool({ connectionString: database, max: 3, application_name: 'aaa-studio-programs', connectionTimeoutMillis: 5000, statement_timeout: 10000, lock_timeout: 3000 })
  theirs.on('error', (e) => console.error('postgres: an idle connection ended: ' + e.message))
  const resource = at.origin + '/mcp'
  const { google, github } = at
  const auth = betterAuth({
    database: pool,
    secret: at.secret,
    baseURL: at.origin,
    basePath: '/auth',
    telemetry: { enabled: false },
    logger: { level: 'error', disableColors: true },
    onAPIError: { errorURL: '/sign-in' },
    socialProviders: { ...(google && { google: { ...google, prompt: 'select_account' as const } }), ...(github && { github }) },
    user: { modelName: 'accounts', fields: { emailVerified: 'email_verified', ...times }, additionalFields: { role: { type: 'string', input: false }, agreedAt: { type: 'date', input: false, fieldName: 'agreed_at' } } },
    session: { modelName: 'sessions', fields: { userId: 'account', expiresAt: 'expires_at', ipAddress: 'ip', userAgent: 'agent', ...times }, expiresIn: 7 * 24 * 3600, updateAge: 24 * 3600 },
    account: {
      modelName: 'identities',
      fields: { userId: 'account', accountId: 'subject', providerId: 'provider', accessToken: 'access_token', refreshToken: 'refresh_token', idToken: 'id_token', accessTokenExpiresAt: 'access_until', refreshTokenExpiresAt: 'refresh_until', ...times },
      // Never by the address alone; added while signed in, the two addresses may differ.
      accountLinking: { enabled: true, disableImplicitLinking: true, allowDifferentEmails: true },
    },
    verification: { modelName: 'verifications', fields: { expiresAt: 'expires_at', ...times } },
    plugins: [
      named(mcp({
        resource, loginPage: '/sign-in', consentPage: '/connect', scopes: ['projects', 'offline_access'], grantTypes: ['authorization_code', 'refresh_token'],
        // A token is a random word that is looked up at each call, so one that was taken away is dead at once.
        disableJwtPlugin: true, storeClientSecret: 'encrypted',
      })),
      // A program whose address does not answer for a while stays connected: its token is renewed by what was read there last.
      cimd({ fetchClientMetadataResource, metadataProfile: 'mcp-2026-07-28', metadataStaleIfError: '24h' }),
    ],
    advanced: {
      database: { generateId: 'uuid' },
      // The prefix __Host- asks a browser for exactly this: secure, the whole site, no other host. The library knows
      // __Secure- alone, so it is told that there is nothing to add.
      cookiePrefix: COOKIE,
      useSecureCookies: false,
      defaultCookieAttributes: { secure: true },
      ipAddress: { disableIpTracking: true },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            const code = cookieOf(ctx?.headers, INVITE_COOKIE)
            const let_in = code && (await people.take(code, randomUUID()))
            if (!let_in) throw no('invite_needed')
            return { data: { ...user, ...let_in, agreedAt: new Date() } }
          },
        },
      },
      session: {
        create: {
          before: async (session) => {
            const who = await people.person(session.userId)
            if (!who || who.blocked || who.leaving) throw no('blocked')
            return { data: { ...session, ipAddress: null } }
          },
        },
      },
      account: { create: { before: noKeys }, update: { before: noKeys } },
    },
  })
  return {
    auth, people, resource, providers: PROVIDERS.filter((p) => at[p]), programs: new Programs(theirs, resource), sharing: new Sharing(pool), deliveries: new Deliveries(theirs),
    premium: (home: (id: string) => Account) => new Premium(pool, people, home),
    orders: at.payos && ((premium: Premium) => new Orders(pool, premium, new Payos(at.payos!), at.origin)),
    close: () => Promise.all([pool.end(), theirs.end()]),
  }
}
export type SignIn = ReturnType<typeof signIn>
