// The SQLite index of a project's characters (Xưởng nhân vật, round A2 of docs/planning/charakuru.md). The character
// folders in AAA_HOME/projects/<project>/avatars are the source of truth; apps/api/avatar/studio.mjs reads them and
// hands this module what it found, after every change and when the API starts. Each character is an asset of the
// project (assets, head 0 until it has catalog revisions) with one row in `avatars`: name, state, step, level, the
// request running on it. Each finished VRM is kept once as a blob (objects/<sha256>) and numbered in `avatar_versions`.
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

/** Keep a finished VRM: the object first, then its number. The same bytes again return the version they already have. */
export function addAvatarVersion(s: Store, p: string, avatar: string, bytes: Uint8Array) {
  ensure(bytes.length > 0, 'EMPTY_FILE')
  const h = hash(Buffer.from(bytes))
  const known = s.get('select version,hash,bytes,created from avatar_versions where project=? and avatar=? and hash=?', p, avatar, h)
  if (known) return known
  s.one('select 1 from avatars where project=? and avatar=?', p, avatar)
  const file = s.object(p, h)
  if (!existsSync(file)) createFile(file, Buffer.from(bytes))
  return s.tx(() => {
    s.run('insert or ignore into blobs values(?,?,?)', p, h, bytes.length)
    const version = Number(s.one('select coalesce(max(version),0)+1 n from avatar_versions where project=? and avatar=?', p, avatar).n)
    const created = Date.now()
    s.run('insert into avatar_versions values(?,?,?,?,?,?)', p, avatar, version, h, bytes.length, created)
    return { version, hash: h, bytes: bytes.length, created }
  })
}

/** The index of a project: one row per character with its finished VRM versions, newest first. */
export function avatarIndex(s: Store, p: string) {
  return s.all('select * from avatars where project=? order by avatar', id.parse(p)).map((r) => ({
    id: String(r.avatar),
    name: String(r.name),
    status: String(r.status),
    step: String(r.step),
    level: Number(r.level),
    finished: r.finished === 1,
    request: r.request ? { id: String(r.request), kind: String(r.request_kind), stage: String(r.request_stage) } : null,
    updatedAt: String(r.updated),
    versions: s
      .all('select version,hash,bytes,created from avatar_versions where project=? and avatar=? order by version desc', p, r.avatar)
      .map((v) => ({ version: Number(v.version), hash: String(v.hash), bytes: Number(v.bytes), created: Number(v.created) })),
  }))
}
