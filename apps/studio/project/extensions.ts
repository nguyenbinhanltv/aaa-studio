// Document extensions: each tool's part of the project's working document (docs/architecture/local.md#document-extensions).
// The shared document (session.ts, apps/api/editor.ts) holds what every project has: the note, labels, removed catalog
// items, the view and uploaded models, plus the store's revision, backups and permissions. Anything a tool adds is a part,
// `extensions[id] = { version, data }`. The editor server stores a part without reading it (it checks the id, the version
// and the size) and keeps parts no tool on the page knows, so a new tool registers here and edits neither the document
// type nor the API schema. This file imports only that and the words, so tests run it in Node (tests/project-extensions.mjs).
import { entriesFit, ENTRY_LIMITS, type Part, type Parts } from "../../../packages/project-api/join";
import { t } from "../lang";

export type { Part, Parts }

/** The most characters a part may take on the server (apps/api/editor.ts PART_LIMIT): a string's length, other data's JSON. */
export const PART_LIMIT = 500000
/** Lowercase words joined by dots, "vfx.presets" (apps/api/editor.ts partId). */
const PART_ID = /^[a-z][a-z0-9-]{0,31}(\.[a-z][a-z0-9-]{0,31}){0,3}$/
const measure = (data: unknown) => (typeof data === 'string' ? data.length : JSON.stringify(data)?.length ?? 0)

export interface DocumentExtension<T = unknown> {
  /** Names the data in saved documents, so it never changes. */
  id: string
  /** What a person calls it in a message: "Preset Kỹ năng VFX". */
  label: string
  /** The version this build writes. A part saved at a lower version goes through upgrade() before use. */
  version: number
  /** The most characters the data may take (measure()), at most PART_LIMIT. */
  limit: number
  /** The data when the document has none. */
  empty(): T
  /** Whether `data` is valid at `version`. */
  valid(data: unknown): data is T
  /** Takes data saved at version `from` (lower than `version`) to `version`. */
  upgrade?(data: unknown, from: number): unknown
  /** Receives the opened document's data (and, when it registers late, the document open already). */
  apply?(data: T, revision: number, saved?: Part): void
  /** The tool's data now, read on save. undefined keeps the part as it was. */
  capture?(): T | undefined
  /** The data is a map whose entries stand alone (name -> value), or the JSON text of one: when two windows changed
   *  different entries both changes are kept (rebase.ts). Without it the part is one value. */
  entries?: true
  /** An entry's value in a few words, for the question when two windows changed the same entry. */
  words?(entry: unknown): string
  /** capture() reads what this browser keeps from page to page, so data never saved is still there on the next open. */
  kept?: true
}

export type RefusalCode = 'EXTENSION_LIMIT' | 'BAD_EXTENSION' | 'NEWER_EXTENSION' | 'VIEW_LIMIT'
export type Refusal = { id: string; code: RefusalCode; message: string }

const registry = new Map<string, DocumentExtension<any>>()
let opened: { parts: Parts; revision: number } | undefined

/** Adds a tool's part. The returned function takes it away again (the part stays in the document, untouched). */
export function registerExtension<T>(ext: DocumentExtension<T>): () => void {
  if (!PART_ID.test(ext.id)) throw Error('extension id ' + ext.id)
  if (!Number.isInteger(ext.version) || ext.version < 1) throw Error('extension version ' + ext.id)
  if (!(ext.limit > 0 && ext.limit <= PART_LIMIT)) throw Error('extension limit ' + ext.id)
  if (registry.has(ext.id)) throw Error('extension registered twice: ' + ext.id)
  registry.set(ext.id, ext)
  if (opened && ext.apply) ext.apply(readPart(ext, opened.parts[ext.id]), opened.revision, opened.parts[ext.id])
  return () => {
    if (registry.get(ext.id) === ext) registry.delete(ext.id)
  }
}

/** The registered tools' parts, for the session's unsaved model and the rebase. */
export const extensions = (): readonly DocumentExtension<any>[] => [...registry.values()]
export const extension = (id: string): DocumentExtension<any> | undefined => registry.get(id)

/** The part's data for its tool: upgraded from an older version, or empty() when missing, invalid or from a newer build. */
export function readPart<T>(ext: DocumentExtension<T>, part: Part | undefined): T {
  if (!part || part.version > ext.version) return ext.empty()
  let data = part.data
  if (part.version < ext.version) {
    if (!ext.upgrade) return ext.empty()
    try {
      data = ext.upgrade(structuredClone(data), part.version)
    } catch {
      return ext.empty()
    }
  }
  return ext.valid(data) ? structuredClone(data) : ext.empty()
}

/** Writes `data` as the tool's part, or says why not (the parts are left as they were). */
export function writePart<T>(parts: Parts, ext: DocumentExtension<T>, data: T): Refusal | undefined {
  const old = parts[ext.id]
  if (old && old.version > ext.version) return refusal(ext, 'NEWER_EXTENSION')
  if (!ext.valid(data)) return refusal(ext, 'BAD_EXTENSION')
  if (measure(data) > ext.limit) return refusal(ext, 'EXTENSION_LIMIT')
  const part = { version: ext.version, data: structuredClone(data) }
  if (!entriesFit(ext.id, part)) return refusal(ext, 'EXTENSION_LIMIT', ENTRY_LIMITS[ext.id])
  parts[ext.id] = part
}

/** `entry`: the limit of one entry, when that is what was passed. */
function refusal(ext: DocumentExtension<any>, code: RefusalCode, entry?: number): Refusal {
  const tail = t(" The rest of the project is still saved.")
  const message =
    entry
      ? t("One entry of {label} is over the limit of {limit} thousand characters, so nothing of it was saved; the copy saved before is kept.{tail}", { label: ext.label, limit: Math.round(entry / 1000), tail })
      : code === 'EXTENSION_LIMIT'
      ? t("{label} is over the limit of {limit} thousand characters, so it was not saved; the copy saved before is kept.{tail}", { label: ext.label, limit: Math.round(ext.limit / 1000), tail })
      : code === 'BAD_EXTENSION'
      ? t("{label} holds data that is not valid, so it was not saved; the copy saved before is kept.{tail}", { label: ext.label, tail })
      : t("{label} was saved by a newer Studio, so it stays as it is.{tail}", { label: ext.label, tail })
  return { id: ext.id, code, message }
}

/** A document was opened: every registered tool receives its data. */
export function openParts(parts: Parts, revision: number) {
  opened = { parts, revision }
  for (const ext of registry.values()) ext.apply?.(readPart(ext, parts[ext.id]), revision, parts[ext.id])
}

/** The parts to save: each registered tool's data now, and every other part exactly as it came. A part that is too
 *  large or invalid keeps its saved value and is named in `refused`. */
export function captureParts(parts: Parts): { parts: Parts; refused: Refusal[] } {
  const out: Parts = { ...parts }
  const refused: Refusal[] = []
  for (const ext of registry.values()) {
    const data = ext.capture?.()
    if (data === undefined) continue
    const no = writePart(out, ext, data)
    if (no) refused.push(no)
  }
  return { parts: out, refused }
}
