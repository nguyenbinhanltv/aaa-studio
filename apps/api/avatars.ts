// The SQLite index of a project's characters (Xưởng nhân vật, round A2 of docs/planning/charakuru.md). The character
// folders in AAA_HOME/projects/<project>/avatars are the source of truth; apps/api/avatar/studio.mjs reads them and
// hands this module what it found, after every change and when the API starts. Each character is an asset of the
// project (assets, head 0 until it has catalog revisions) with one row in `avatars`: name, state, step, level, the
// request running on it. Each finished VRM is kept once as a blob (objects/<sha256>) and numbered in `avatar_versions`.
// Round A8: the version the project uses is the one in `avatar_current` (migration 006), else the newest. Finishing
// makes the version it kept the current one; picking an older version goes back to it (the Nhân vật and Hoạt ảnh
// workspaces open the current version).
import { existsSync } from 'node:fs'
import { Store, createFile, ensure, hash, id } from './db.ts'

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
export function indexAvatars(s: Store, p: string, items: AvatarItem[], request: AvatarRequest | null) {
  id.parse(p)
  const now = Date.now()
  s.tx(() => {
    s.run('insert or ignore into projects values(?,?)', p, now)
    for (const c of items) {
      ensure(character.test(c.id), 'BAD_AVATAR')
      s.run('insert or ignore into assets values(?,?,0)', p, c.id)
      s.run(
        `insert into avatars values(?,?,?,?,?,?,?,null,null,null,?,?) on conflict(project,avatar) do update set
          name=excluded.name,status=excluded.status,step=excluded.step,level=excluded.level,finished=excluded.finished,
          updated=excluded.updated,synced=excluded.synced`,
        p,
        c.id,
        c.name.slice(0, 200),
        c.error ? 'broken' : 'active',
        c.step,
        Math.max(0, Math.min(4, Math.trunc(c.level) || 0)),
        c.finished ? 1 : 0,
        c.updatedAt,
        now,
      )
    }
    const present = new Set(items.map((c) => c.id))
    const gone = s
      .all("select avatar from avatars where project=? and status<>'trashed'", p)
      .map((r) => String(r.avatar))
      .filter((a) => !present.has(a))
    for (const a of gone) s.run("update avatars set status='trashed',synced=? where project=? and avatar=?", now, p, a)
    s.run('update avatars set request=null,request_kind=null,request_stage=null where project=? and request is not null', p)
    if (request)
      s.run(
        'update avatars set request=?,request_kind=?,request_stage=? where project=? and avatar=?',
        request.id,
        request.kind,
        request.stage,
        p,
        request.characterId,
      )
  })
}

/** Keep a finished VRM: the object first, then its number. The same bytes again return the version they already have.
 *  Either way that version becomes the one in use. */
export function addAvatarVersion(s: Store, p: string, avatar: string, bytes: Uint8Array) {
  ensure(bytes.length > 0, 'EMPTY_FILE')
  const h = hash(Buffer.from(bytes))
  const known = s.get('select version,hash,bytes,created from avatar_versions where project=? and avatar=? and hash=?', p, avatar, h)
  if (known) {
    pickAvatarVersion(s, p, avatar, Number(known.version))
    return known
  }
  s.one('select 1 from avatars where project=? and avatar=?', p, avatar)
  const file = s.object(p, h)
  if (!existsSync(file)) createFile(file, Buffer.from(bytes))
  return s.tx(() => {
    s.run('insert or ignore into blobs values(?,?,?)', p, h, bytes.length)
    const version = Number(s.one('select coalesce(max(version),0)+1 n from avatar_versions where project=? and avatar=?', p, avatar).n)
    const created = Date.now()
    s.run('insert into avatar_versions values(?,?,?,?,?,?)', p, avatar, version, h, bytes.length, created)
    pickAvatarVersion(s, p, avatar, version)
    return { version, hash: h, bytes: bytes.length, created }
  })
}

/** Use this version of the character from now on (going back to an earlier one, or the one just finished). */
export function pickAvatarVersion(s: Store, p: string, avatar: string, version: number) {
  ensure(Number.isSafeInteger(version) && version > 0, 'BAD_VERSION', 422)
  ensure(s.get('select 1 from avatar_versions where project=? and avatar=? and version=?', p, avatar, version), 'NOT_FOUND', 404)
  s.run(
    'insert into avatar_current values(?,?,?) on conflict(project,avatar) do update set version=excluded.version',
    p,
    avatar,
    version,
  )
  return version
}

/** The blob of one version: its hash, size and file under objects/. */
export function avatarVersionFile(s: Store, p: string, avatar: string, version: number) {
  const v = s.get('select hash,bytes from avatar_versions where project=? and avatar=? and version=?', p, avatar, version)
  ensure(v, 'NOT_FOUND', 404)
  return { hash: String(v.hash), bytes: Number(v.bytes), file: s.object(p, String(v.hash)) }
}

/** The index of a project: one row per character with its finished VRM versions, newest first, and the version in
 *  use (`current`: the one picked, else the newest; null before the first). */
export function avatarIndex(s: Store, p: string) {
  return s
    .all(
      `select a.*,coalesce(c.version,(select max(version) from avatar_versions v where v.project=a.project and v.avatar=a.avatar)) current
        from avatars a left join avatar_current c on c.project=a.project and c.avatar=a.avatar where a.project=? order by a.avatar`,
      id.parse(p),
    )
    .map((r) => ({
      id: String(r.avatar),
      name: String(r.name),
      status: String(r.status),
      step: String(r.step),
      level: Number(r.level),
      finished: r.finished === 1,
      request: r.request ? { id: String(r.request), kind: String(r.request_kind), stage: String(r.request_stage) } : null,
      updatedAt: String(r.updated),
      current: r.current === null ? null : Number(r.current),
      versions: s
        .all('select version,hash,bytes,created from avatar_versions where project=? and avatar=? order by version desc', p, r.avatar)
        .map((v) => ({ version: Number(v.version), hash: String(v.hash), bytes: Number(v.bytes), created: Number(v.created) })),
    }))
}
