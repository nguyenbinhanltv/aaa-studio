// The files of an account on the server: an S3 bucket (SeaweedFS). The other half of the store there is postgres.ts.
// Every account has a prefix of its own, and a Bucket is made for one account: no name leads to another's files. The copies
// (copies.ts) are the only ones that look at a whole bucket.
import { openAsBlob } from 'node:fs'
import { Readable } from 'node:stream'
import { AwsClient } from 'aws4fetch'
import { ensure, Fault, hash, safeName, type Files, type Kept } from './db.ts'

export interface BucketAt {
  endpoint: string
  bucket: string
  accessKey: string
  secretKey: string
  /** What a request is signed for; the cluster's own store takes any. */
  region?: string
}
/** One version of a file; `here`: the one that is read; `mark`: only the word that the file was taken away. */
export interface Version extends Kept {
  version: string
  here: boolean
  mark: boolean
}
const LIMIT = 120000
const text = (xml: string) => xml.replace(/&(?:#(\d+)|(\w+));/g, (all, n, word) => (n ? String.fromCodePoint(Number(n)) : ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[word as string] ?? all)))
const field = (xml: string, name: string) => text(new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1] ?? '')

export class Objects implements Files {
  #client: AwsClient
  #root: string
  #prefix: string
  #limit: number
  /** `limit`: how long one request may take, in milliseconds. */
  constructor(at: BucketAt, prefix = '', limit = LIMIT) {
    // It asks again after a server's error or "slow down"; every request here may be sent twice.
    this.#client = new AwsClient({ accessKeyId: at.accessKey, secretAccessKey: at.secretKey, service: 's3', region: at.region ?? 'us-east-1', retries: 3 })
    this.#root = at.endpoint.replace(/\/+$/, '') + '/' + at.bucket
    this.#prefix = prefix
    this.#limit = limit
  }
  /** `fine`: the answers that are no error, beside those of the 2xx. */
  async #ask(method: string, name: string, fine: number[] = [], headers: Record<string, string> = {}, body?: Blob) {
    const at = this.#root + '/' + (this.#prefix + safeName(name)).split('/').map(encodeURIComponent).join('/')
    return this.#send(at, method, fine, headers, body)
  }
  async #send(at: string, method: string, fine: number[], headers: Record<string, string>, body?: Blob) {
    let r: Response
    try {
      r = await this.#client.fetch(at, { method, headers, body, signal: AbortSignal.timeout(this.#limit) })
    } catch {
      throw new Fault('BUSY') // not there, or no answer in time
    }
    if (r.ok || fine.includes(r.status)) return r
    const code = field(await r.text().catch(() => ''), 'Code')
    if (r.status === 507 || /StorageFull|QuotaExceeded/i.test(code)) throw new Fault('DISK_FULL')
    if (r.status >= 500 || r.status === 429) throw new Fault('BUSY')
    throw Error(`The file store refused ${method}: ${r.status} ${code}`)
  }
  async has(name: string) {
    return (await this.#ask('HEAD', name, [404])).ok
  }
  async get(name: string) {
    const r = await this.#ask('GET', name, [404])
    ensure(r.ok, 'MISSING_ARTIFACT')
    return Buffer.from(await r.arrayBuffer())
  }
  /** For a file too large for the memory. */
  async open(name: string) {
    const r = await this.#ask('GET', name, [404])
    ensure(r.ok && r.body, 'MISSING_ARTIFACT')
    return Readable.fromWeb(r.body as import('node:stream/web').ReadableStream)
  }
  async part(name: string, start: number, length: number) {
    if (length <= 0) return Buffer.alloc(0)
    const r = await this.#ask('GET', name, [404, 416], { Range: `bytes=${start}-${start + length - 1}` })
    ensure(r.status !== 404, 'MISSING_ARTIFACT')
    const data = Buffer.from(await r.arrayBuffer())
    return r.status === 416 ? Buffer.alloc(0) : data
  }
  async list(folder: string) {
    const found: (Kept & { etag: string })[] = []
    for (let next = ''; ; ) {
      const query = new URLSearchParams({ 'list-type': '2', prefix: this.#prefix + (folder && safeName(folder) + '/'), ...(next && { 'continuation-token': next }) })
      const xml = await (await this.#send(this.#root + '?' + query, 'GET', [], {})).text()
      for (const [, one] of xml.matchAll(/<Contents>(.*?)<\/Contents>/gs))
        found.push({ name: field(one, 'Key').slice(this.#prefix.length), bytes: Number(field(one, 'Size')), at: Date.parse(field(one, 'LastModified')), etag: field(one, 'ETag').replaceAll('"', '') })
      next = field(xml, 'IsTruncated') === 'true' ? field(xml, 'NextContinuationToken') : ''
      if (!next) return found
    }
  }
  /** The server checks the file against its SHA-256 before it keeps it. */
  async #put(name: string, body: Blob, sha256: string, fine: number[] = [], headers = {}) {
    await (await this.#ask('PUT', name, fine, { ...headers, 'X-Amz-Content-Sha256': sha256 }, body)).arrayBuffer()
  }
  async put(name: string, data: Buffer | string) {
    await this.#put(name, new Blob([new Uint8Array(Buffer.from(data))]), hash(data))
  }
  /** One step on the server: of two that are sent at once, one is written, and 412 tells the other. */
  #new(name: string, body: Blob, sha256: string) {
    return this.#put(name, body, sha256, [412], { 'If-None-Match': '*' })
  }
  async add(name: string, data: Buffer) {
    await this.#new(name, new Blob([new Uint8Array(data)]), hash(data))
  }
  async take(name: string, path: string, sha256: string) {
    await this.#new(name, await openAsBlob(path), sha256) // read from the disk as it is sent
  }
  /** A file of this computer, in the place of the one there was. */
  async send(name: string, path: string, sha256: string) {
    await this.#put(name, await openAsBlob(path), sha256)
  }
  async putAll(folder: string, files: Map<string, Buffer | string>) {
    for (const [name, data] of files) await this.put(folder + '/' + name, data)
  }
  async remove(name: string) {
    await this.#ask('DELETE', name, [404])
  }
  /** Every version of every file, or of those below a folder, the ones taken away and replaced too, which the server keeps for
   *  30 days (k8s/data). */
  async versions(folder = '') {
    const found: Version[] = []
    for (let next: Record<string, string> = {}; ; ) {
      const xml = await (await this.#send(this.#root + '?' + new URLSearchParams({ versions: '', prefix: this.#prefix + (folder && safeName(folder) + '/'), ...next }), 'GET', [], {})).text()
      for (const [, kind, one] of xml.matchAll(/<(Version|DeleteMarker)>(.*?)<\/\1>/gs))
        found.push({ name: field(one, 'Key').slice(this.#prefix.length), version: field(one, 'VersionId'), bytes: Number(field(one, 'Size')), at: Date.parse(field(one, 'LastModified')), here: field(one, 'IsLatest') === 'true', mark: kind === 'DeleteMarker' })
      if (field(xml, 'IsTruncated') !== 'true') return found
      next = { 'key-marker': field(xml, 'NextKeyMarker'), 'version-id-marker': field(xml, 'NextVersionIdMarker') }
    }
  }
  /** Nobody brings this version back. */
  async erase({ name, version }: Version) {
    const at = this.#root + '/' + (this.#prefix + safeName(name)).split('/').map(encodeURIComponent).join('/')
    await this.#send(at + '?versionId=' + encodeURIComponent(version), 'DELETE', [404], {})
  }
  /** S3 does not say. What an account may take is asked of its quota, and a full disk refuses the file. */
  async free() {
    return Infinity
  }
}
export class Bucket extends Objects {
  constructor(at: BucketAt, tenant: string) {
    ensure(/^[0-9a-f-]{36}$/.test(tenant), 'BAD_PATH')
    super(at, 't/' + tenant + '/')
  }
}
