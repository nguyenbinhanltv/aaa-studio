// Offline part study. Give a JSON guide and a fresh folder outside the published assets.
// Nothing in a character or its project is touched. An artist chooses whether to attach a result.
import { createHash } from 'node:crypto'
import { lstat, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { setImmediate } from 'node:timers/promises'
import { crc32, deflateSync } from 'node:zlib'
import { glb } from '../../packages/avatar/guide-glb.mjs'
import { inspect, pictures } from './guide-check.mjs'
import { guideOf, surface } from './guide-surface.mjs'

const fingerprint = bytes => createHash('sha256').update(bytes).digest('hex')
const protocol = 'aaa.part/1'
const resolution = 384

function picture(mask) {
  const u32 = v => { const a = Buffer.alloc(4); a.writeUInt32BE(v); return a }
  const chunk = (name, bytes) => {
    const payload = Buffer.concat([Buffer.from(name), bytes])
    return Buffer.concat([u32(bytes.length), payload, u32(crc32(payload))])
  }
  const scan = Buffer.alloc(resolution * (resolution + 1))
  for (let i = 0; i < mask.length; i++) scan[i + 1 + Math.floor(i / resolution)] = mask[i] ? 245 : 18
  const header = Buffer.concat([u32(resolution), u32(resolution), Buffer.from([8, 0, 0, 0, 0])])
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', deflateSync(scan)), chunk('IEND', Buffer.alloc(0))])
}

async function fresh(path) {
  const previous = await lstat(path).catch(error => { if (error.code !== 'ENOENT') throw error })
  if (previous) throw Error('Choose a new folder for the candidate')
}

export async function makePart(data, folder, signal) {
  signal?.throwIfAborted()
  const start = performance.now(), guide = guideOf(data)
  const out = resolve(folder), source = fingerprint(JSON.stringify(guide))
  await fresh(out)
  const dir = await mkdtemp(join(dirname(out), '.part-'))
  const write = (name, bytes) => writeFile(join(dir, name), bytes, { flag: 'wx', signal })
  const record = (name, obj) => write(name, JSON.stringify(obj, null, 2) + '\n')
  let moved = false
  try {
    const meshes = [], levels = []
    for (let lod = 0; lod < 3; lod++) {
      await setImmediate(null, { signal })
      const mesh = surface(guide, lod)
      meshes.push(mesh)
      const stats = inspect(guide, mesh)
      const data = glb(guide, mesh, source)
      const bytes = [mesh.p, mesh.uv, mesh.indices, mesh.normal, mesh.joints, mesh.weights, mesh.colours].reduce((n, a) => n + a.byteLength, 0)
      const file = 'lod' + lod + '.glb'
      levels.push({ lod, ...stats, file, vertices: mesh.p.length / 3, triangles: mesh.indices.length / 3,
        drawCalls: 1, geometryBytes: bytes, fileBytes: data.length, sha256: fingerprint(data) })
      // Keep bad geometry out of the workshop. Its diagnostics are still useful to the artist.
      if (stats.pass) await write(file, data)
    }
    const images = pictures(meshes, resolution)
    for (const [i, { row, iou }] of images.entries()) {
      const level = levels[i]
      level.iou = iou
      level.rating = !level.pass ? 'repair' : Math.min(...iou) < [1, 0.98, 0.96][i] ? 'review' : 'candidate'
      level.views = []
      for (const [n, mask] of row.entries()) {
        signal?.throwIfAborted()
        const name = 'lod' + i + '-' + n * 45 + '.png'
        level.views.push(name)
        await write(name, picture(mask))
      }
    }
    const pass = levels.every(l => l.pass)
    const report = { protocol, pass, levels, elapsedMs: Math.round(performance.now() - start) }
    const manifest = { protocol, source, guide, units: 'metres', space: 'anchor', approval: 'pending',
      mask: ['root to tip', 'seam', 'tip to root'], report: 'report.json',
      candidates: levels.filter(l => l.pass).map(({ file, sha256, rating }) => ({ file, sha256, rating })) }
    await record('manifest.json', manifest)
    await record('report.json', report)
    await fresh(out)
    signal?.throwIfAborted()
    await rename(dir, out)
    moved = true
    return report
  } finally {
    if (!moved) await rm(dir, { recursive: true, force: true })
  }
}

if (import.meta.main) {
  const [file, folder, ...more] = process.argv.slice(2)
  const controller = new AbortController()
  process.once('SIGINT', () => controller.abort())
  process.once('SIGTERM', () => controller.abort())
  try {
    if (!file || !folder || more.length) throw Error('node pipelines/avatar/part.mjs <guide.json> <new-folder>')
    const stat = await lstat(file)
    if (!stat.isFile() || stat.size > 65536) throw Error('Use a guide file up to 64 KiB')
    const report = await makePart(JSON.parse(await readFile(file, 'utf8')), folder, controller.signal)
    for (const level of report.levels) console.log(level.file, level.rating, level.triangles, 'triangles, min IoU', Math.min(...level.iou).toFixed(3))
    if (!report.pass) process.exitCode = 1
  } catch (error) {
    console.error(error.message)
    process.exitCode = controller.signal.aborted ? 130 : 1
  }
}
