// A sample character for the avatar engine tests (tests/avatar-engine.mjs): what an agent registers at each step,
// written into project.json the way the registration commands write it, with small stand-in files (no Tripo, no
// Blender, no image service). Every function takes the project and its FolderFiles (as updateCharacter from
// pipelines/avatar/early-store.mjs gives them) and changes both; the engine's own validators check the result on save.
import { createHash, randomUUID } from 'node:crypto'
import zlib from 'node:zlib'
import { beginProduction, analysisStamp, assemblyStamp } from '../../packages/avatar/production.mjs'
import { reviewSourceStamp } from '../../packages/avatar/review-vrm.mjs'
import { sourceModelStamp } from '../../packages/avatar/source-blend.mjs'
import { expressionModelStamp, expressionSourceStamp } from '../../packages/avatar/expression-authoring.mjs'

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')

/** A valid RGB PNG of w x h pixels of one grey (value), for source pictures, the 8 images and the three views. */
export function png(w = 4, h = 4, value = 0x80) {
  const crc = (b) => {
    let c = ~0
    for (const x of b) {
      c ^= x
      for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1
    }
    return ~c >>> 0
  }
  const chunk = (type, data) => {
    const t = Buffer.concat([Buffer.from(type), data])
    const out = Buffer.alloc(8 + data.length + 4)
    out.writeUInt32BE(data.length, 0)
    t.copy(out, 4)
    out.writeUInt32BE(crc(t), 8 + data.length)
    return out
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr.set([8, 2, 0, 0, 0], 8)
  const raw = Buffer.alloc((w * 3 + 1) * h, value)
  for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}

// Stand-in bytes for a model, a Blend or a VRM: unique per label, never parsed by the routes the tests use.
const stand = (label) => Buffer.from(`avatar-engine sample: ${label} ${randomUUID()}\n`)
// A model asset must at least start like a binary FBX 7.x (packages/avatar/project.mjs checkFBX): the header,
// version 7400, then the label.
function fbx(label) {
  const head = Buffer.alloc(27)
  head.write('Kaydara FBX Binary  \0\x1a\0', 0, 'latin1')
  head.writeUInt32LE(7400, 23)
  return Buffer.concat([head, stand(label)])
}

function doc(p, files, path, bytes, filename) {
  const entry = { path, sha256: sha256(bytes), filename: filename ?? path.split('/').pop() }
  p.documents ??= []
  p.documents.push(entry)
  files.set(path, bytes)
  return entry
}

let candidates = 0
/** tripo-receive.mjs registering one head or body model from Tripo (step 2 → 3: models, regenerate). */
export function addCandidate(p, files, source) {
  const w = beginProduction(p)
  const id = `${source}-${++candidates}`
  const d = doc(p, files, `documents/production/${source}/${id}.fbx`, fbx(id + '.fbx'))
  w.candidates[source].push({ id, name: `${source} ${candidates}`, path: d.path, sha256: d.sha256, normalization: { offset: [0, 0, 0], scale: 1 } })
  return id
}

/** models: one head and one body candidate. */
export function models(p, files) {
  addCandidate(p, files, 'head')
  addCandidate(p, files, 'body')
}

/** materials: the chosen candidates split into parts, textured in the three groups and assembled (tripo-project.mjs assemble);
 *  `part`: a real FBX for the head and the body instead of a stand-in, with how each is normalized ({ bytes, body,
 *  head_neutral }), for the tests that show them. */
export function materials(p, files, part) {
  const w = beginProduction(p)
  for (const s of ['head', 'body']) w.selected[s] = w.candidates[s].at(-1).id
  w.components = [
    { id: 'c-head', source: 'head', role: 'head', vertices: 8, faces: 6, min: [-0.1, 1.4, -0.1], max: [0.1, 1.7, 0.1] },
    { id: 'c-upper', source: 'body', role: 'body', vertices: 8, faces: 6, min: [-0.2, 0.9, -0.1], max: [0.2, 1.4, 0.1] },
    { id: 'c-lower', source: 'body', role: 'body', vertices: 8, faces: 6, min: [-0.2, 0, -0.1], max: [0.2, 0.9, 0.1] },
  ]
  w.textureGroups = [
    { id: 'head', name: 'Head', components: ['c-head'] },
    { id: 'upper_body', name: 'Upper body', components: ['c-upper'] },
    { id: 'lower_body', name: 'Lower body', components: ['c-lower'] },
  ]
  w.inventory = (({ path, sha256 }) => ({ path, sha256 }))(doc(p, files, 'documents/production/inventory.fbx', fbx('inventory.fbx')))
  w.sourceStamp = analysisStamp(p)
  for (const role of ['body', 'head_neutral']) {
    const bytes = part?.bytes ?? fbx(role + '.fbx')
    const path = `assets/${randomUUID()}/${role}.fbx`
    p.assets.push({ path, role, sha256: sha256(bytes), filename: role + '.fbx', resources: [], normalization: part?.[role] ?? { offset: [0, 0, 0], scale: 1 } })
    files.set(path, bytes)
  }
  p.placements.head ??= { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }
  p.placements.body ??= { position: [0, 0, 0], rotation: [0, 0, 0], scale: 1 }
  w.phase = 'assembled'
  w.assemblyStamp = assemblyStamp(p)
}

/** The review VRM and its spring check, as rig.mjs finish and expressions.mjs finish register them; `given`: real bytes
 *  (packages/avatar/sample-vrm.mjs) instead of a stand-in, for the export test (updateCharacter passes the folder third). */
function reviewVRM(p, files, given) {
  const bytes = given instanceof Uint8Array ? Buffer.from(given) : stand('review.vrm')
  const vrm = doc(p, files, `documents/vrm/${sha256(bytes)}.vrm`, bytes, 'review.vrm')
  p.reviewVRM = { version: 2, path: vrm.path, sha256: vrm.sha256, sourceStamp: reviewSourceStamp(p) }
  delete p.vrmExport
  p.springVerification = { version: 1, blendHash: p.springSetup.blendHash, vrmHash: vrm.sha256, targets: [], runtime: {} }
  return vrm
}

/** rig: the assembled, weighted model with springs, its source Blend and a review VRM (rig.mjs finish). */
export function rig(p, files, vrm) {
  const bytes = fbx('assembled.fbx')
  const path = `assets/${randomUUID()}/assembled.fbx`
  p.assets.push({ path, role: 'assembled', sha256: sha256(bytes), filename: 'assembled.fbx', resources: [] })
  files.set(path, bytes)
  p.mode = 'assembled'
  p.updatedModel = { path, previous: null, at: new Date().toISOString() }
  p.workflow = { ...p.workflow, phase: 'springs' }
  const blend = stand('character.blend')
  const blendHash = sha256(blend)
  p.springSetup = { version: 1, blendHash, modelHash: sha256(bytes) }
  const source = doc(p, files, `documents/source-blend/${blendHash}.blend`, blend, 'character.blend')
  p.sourceBlend = { version: 1, path: source.path, sha256: source.sha256, modelStamp: sourceModelStamp(p) }
  reviewVRM(p, files, vrm)
}

/** expressions: the authored keys integrated into the body, a new source Blend and review VRM (expressions.mjs register). */
export function expressions(p, files, vrm) {
  const sourceSha256 = p.sourceBlend.sha256
  const out = {}
  for (const name of ['blend', 'glb', 'report', 'session']) {
    const ext = { blend: 'blend', glb: 'glb', report: 'json', session: 'json' }[name]
    out[name] = doc(p, files, `documents/expression-authoring/${randomUUID()}/${name}.${ext}`, stand(name + '.' + ext))
  }
  const report = doc(p, files, `documents/expression-integration/${randomUUID()}.json`, stand('integration.json'))
  // The integrated Blend replaces the source Blend; the spring setup follows it (as integrate-expressions.py does).
  const blend = stand('integrated.blend')
  const blendHash = sha256(blend)
  p.springSetup = { ...p.springSetup, blendHash }
  const source = doc(p, files, `documents/source-blend/${blendHash}.blend`, blend, 'character.blend')
  p.sourceBlend = { version: 1, path: source.path, sha256: source.sha256, modelStamp: sourceModelStamp(p) }
  const review = reviewVRM(p, files, vrm)
  p.expressionAuthoring = {
    version: 2,
    sourceStamp: expressionSourceStamp(p),
    sourceSha256,
    visualReview: 'ready_for_review',
    userReview: 'pending',
    keys: { aa: [{ object: 'Face', key: 'EA_aa' }], blink: [{ object: 'Face', key: 'EA_blink' }] },
    files: Object.values(out).map((d) => ({ path: d.path, relative: d.path.split('/').pop(), sha256: d.sha256 })),
    blend: out.blend.path,
    glb: out.glb.path,
    report: out.report.path,
    session: out.session.path,
    integration: {
      version: 1,
      sourceBlendHash: sourceSha256,
      authoredBlendHash: out.blend.sha256,
      resultBlendHash: source.sha256,
      vrmHash: review.sha256,
      modelStamp: expressionModelStamp(p),
      report: report.path,
    },
  }
}
