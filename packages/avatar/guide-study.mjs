// The worker owns all geometry and temporary masks until a complete result is posted.
import { guideOf, surface } from './guide-surface.mjs'
import { inspect, pictures } from './guide-check.mjs'
import { glb } from './guide-glb.mjs'

const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
  x => x.toString(16).padStart(2, '0')).join('')

export async function study(input) {
  const start = performance.now(), guide = guideOf(input)
  const source = await sha(new TextEncoder().encode(JSON.stringify(guide)))
  const resolution = 256
  const models = [0, 1, 2].map(lod => surface(guide, lod))
  const views = pictures(models, resolution)
  const levels = await Promise.all(models.map(async (mesh, lod) => {
    const { iou, row } = views[lod]
    const stats = inspect(guide, mesh)
    const file = stats.pass ? glb(guide, mesh, source) : undefined
    const geometryBytes = [mesh.p, mesh.uv, mesh.indices, mesh.normal, mesh.joints, mesh.weights, mesh.colours]
      .reduce((n, a) => n + a.byteLength, 0)
    return { file, masks: row, report: {
      ...stats, lod, iou, vertices: mesh.p.length / 3, triangles: mesh.indices.length / 3, drawCalls: 1,
      geometryBytes, fileBytes: file?.byteLength ?? 0, sha256: file && await sha(file),
      rating: !stats.pass ? 'repair' : Math.min(...iou) < [1, 0.98, 0.96][lod] ? 'review' : 'candidate'
    } }
  }))
  return { source, guide, resolution, levels, elapsedMs: Math.round(performance.now() - start) }
}
