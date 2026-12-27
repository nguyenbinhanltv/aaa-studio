// The SQLite index of a project's characters (Xưởng nhân vật, round A2 of docs/planning/charakuru.md). The character
// folders in AAA_HOME/projects/<project>/avatars are the source of truth; apps/api/avatar/studio.mjs reads them and
// hands this module what it found, after every change and when the API starts. Each character is an asset of the
// project (assets, head 0 until it has catalog revisions) with one row in `avatars`: name, state, step, level, the
// request running on it. Each finished VRM is kept once as a blob (objects/<sha256>) and numbered in `avatar_versions`.
// Round A8: the version the project uses is the one in `avatar_current` (migration 006), else the newest. Finishing
// makes the version it kept the current one; picking an older version goes back to it (the Nhân vật and Hoạt ảnh
// workspaces open the current version).
import { ensure, id, type Store, type Tx } from './db.ts'
import { keeping } from './catalog.ts'

export interface AvatarItem {
  id: string
  name: string
  updatedAt: string
  step: string
  level: number
  finished: boolean
  /** project.json cannot be read. */
  error?: string
}
export interface AvatarRequest {
  id: string
  characterId: string
  kind: string
  stage: string
}
const character = /^c_[0-9a-z]{8}$/

/** Write what is on disk: every character of the project and the request, if any. A character no longer on disk (moved
 *  to the store's .trash) keeps its row and versions, marked `trashed`. */
export async function indexAvatars(s: Tx, p: string, items: AvatarItem[], request: AvatarRequest | null) {
  id.parse(p)
  const now = Date.now()
  await s.tx(async (t) => {
    await t.run('insert into projects values(?,?) on conflict do nothing', p, now)
    for (const c of items) {
      ensure(character.test(c.id), 'BAD_AVATAR')
      await t.run('insert into assets values(?,?,0) on conflict do nothing', p, c.id)
      const row = [
        c.name.slice(0, 200),
        c.error ? 'broken' : 'active',
        c.step,
        Math.max(0, Math.min(4, Math.trunc(c.level) || 0)),
        c.finished ? 1 : 0,
        c.updatedAt,
        now,
        p,
        c.id,
      ]
      if (!(await t.run('update avatars set name=?,status=?,step=?,level=?,finished=?,updated=?,synced=? where project=? and avatar=?', ...row)))
        await t.run('insert into avatars(name,status,step,level,finished,updated,synced,project,avatar) values(?,?,?,?,?,?,?,?,?)', ...row)
    }
    const present = new Set(items.map((c) => c.id))
    const gone = (await t.all("select avatar from avatars where project=? and status<>'trashed'", p))
      .map((r) => String(r.avatar))
      .filter((a) => !present.has(a))
    for (const a of gone) await t.run("update avatars set status='trashed',synced=? where project=? and avatar=?", now, p, a)
    await t.run('update avatars set request=null,request_kind=null,request_stage=null where project=? and request is not null', p)
    if (request)
      await t.run(
        'update avatars set request=?,request_kind=?,request_stage=? where project=? and avatar=?',
        request.id,
        request.kind,
        request.stage,
        p,
        request.characterId,
      )
  })
}

/** The version that contains exactly these bytes, irrespective of the version in use. */
export const avatarVersionByHash = (t: Tx, p: string, avatar: string, hash: string) =>
  t.get('select version,hash,bytes,created from avatar_versions where project=? and avatar=? and hash=?', p, avatar, hash)

/** The number of a finished VRM whose file is kept already: the one it has, or the next. It becomes the one in use. */
export async function numberAvatarVersion(t: Tx, p: string, avatar: string, { hash, bytes }: { hash: string; bytes: number }) {
  const known = await avatarVersionByHash(t, p, avatar, hash)
  if (known) {
    await pickAvatarVersion(t, p, avatar, Number(known.version))
    return known
  }
  await t.one('select 1 from avatars where project=? and avatar=?', p, avatar)
  await t.run('insert into blobs values(?,?,?) on conflict do nothing', p, hash, bytes)
  const version = Number((await t.one('select coalesce(max(version),0)+1 n from avatar_versions where project=? and avatar=?', p, avatar)).n), created = Date.now()
  await t.run('insert into avatar_versions values(?,?,?,?,?,?)', p, avatar, version, hash, bytes, created)
  await pickAvatarVersion(t, p, avatar, version)
  return { version, hash, bytes, created }
}
/** Keep a finished VRM: the object first, then its number. The same bytes again return the version they already have.
 *  Either way that version becomes the one in use. */
export async function addAvatarVersion(s: Store, p: string, avatar: string, given: Uint8Array) {
  ensure(given.length > 0, 'EMPTY_FILE')
  const bytes = Buffer.from(given)
  return keeping(s, p, async (t, keep) => numberAvatarVersion(t, p, avatar, { hash: await keep(bytes), bytes: bytes.length }))
}

/** Use this version of the character from now on (going back to an earlier one, or the one just finished). */
export async function pickAvatarVersion(s: Tx, p: string, avatar: string, version: number) {
  ensure(Number.isSafeInteger(version) && version > 0, 'BAD_VERSION')
  ensure(await s.get('select 1 from avatar_versions where project=? and avatar=? and version=?', p, avatar, version), 'NOT_FOUND')
  await s.tx(async (t) => {
    if (!(await t.run('update avatar_current set version=? where project=? and avatar=?', version, p, avatar)))
      await t.run('insert into avatar_current values(?,?,?)', p, avatar, version)
  })
  return version
}

/** The version of a character that the project uses: the one picked, else the newest; null before the first. */
export async function versionInUse(s: Tx, p: string, avatar: string): Promise<number | null> {
  const r = await s.get('select coalesce((select version from avatar_current where project=? and avatar=?),(select max(version) from avatar_versions where project=? and avatar=?)) n', p, avatar, p, avatar)
  return r?.n == null ? null : Number(r.n)
}

/** The blob of one version, by its SHA-256, and its size. */
export async function avatarVersionFile(s: Tx, p: string, avatar: string, version: number) {
  const v = await s.get('select hash,bytes from avatar_versions where project=? and avatar=? and version=?', p, avatar, version)
  ensure(v, 'NOT_FOUND')
  return { hash: String(v.hash), bytes: Number(v.bytes) }
}

/** The index of a project: one row per character with its finished VRM versions, newest first, and the version in
 *  use (`current`: the one picked, else the newest; null before the first). */
export async function avatarIndex(s: Tx, p: string) {
  const rows = await s.all(
    `select a.*,coalesce(c.version,(select max(version) from avatar_versions v where v.project=a.project and v.avatar=a.avatar)) current
      from avatars a left join avatar_current c on c.project=a.project and c.avatar=a.avatar where a.project=? order by a.avatar`,
    id.parse(p),
  )
  return Promise.all(
    rows.map(async (r) => ({
      id: String(r.avatar),
      name: String(r.name),
      status: String(r.status),
      step: String(r.step),
      level: Number(r.level),
      finished: r.finished === 1,
      request: r.request ? { id: String(r.request), kind: String(r.request_kind), stage: String(r.request_stage) } : null,
      updatedAt: String(r.updated),
      current: r.current === null ? null : Number(r.current),
      versions: (
        await s.all('select version,hash,bytes,created from avatar_versions where project=? and avatar=? order by version desc', p, r.avatar)
      ).map((v) => ({ version: Number(v.version), hash: String(v.hash), bytes: Number(v.bytes), created: Number(v.created) })),
    })),
  )
}
