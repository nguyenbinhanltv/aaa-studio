// What the Studio cannot read in a model, told from the description at the head of its GLB alone: no picture and no shape is
// read for it. The page asks it of a file before it is saved and of a saved one (apps/studio/project/unread.ts has the words),
// the server when an agent adds one (apps/api/unread.ts). Nothing is refused for it: a file is taken as it always was.
//
// It says what the Studio's loader does with such a file: three.js' GLTFLoader with the meshopt decoder and no other, and
// three-vrm for a VRM. tests/model-facts.mjs holds these lists against the installed versions of both.

/** The extensions that loader reads, or leaves out without harm. */
export const READ = [
  'KHR_lights_punctual', 'KHR_materials_clearcoat', 'KHR_materials_dispersion', 'KHR_materials_ior', 'KHR_materials_sheen', 'KHR_materials_specular',
  'KHR_materials_transmission', 'KHR_materials_iridescence', 'KHR_materials_anisotropy', 'KHR_materials_unlit', 'KHR_materials_volume',
  'KHR_texture_transform', 'KHR_mesh_quantization', 'KHR_materials_emissive_strength', 'EXT_materials_bump', 'EXT_texture_webp', 'EXT_texture_avif',
  'EXT_meshopt_compression', 'EXT_mesh_gpu_instancing',
]
/** Those it knows and cannot unpack, as no decoder is set. */
export const PACKED = { KHR_draco_mesh_compression: 'Draco', KHR_texture_basisu: 'KTX2' } as const
/** A packing it does not know yet. A file that needs it has nothing plain in its place, so it does not open. */
export const PACKED_NEW = 'KHR_meshopt_compression'
/** Those that three-vrm reads in a VRM. */
export const VRM_READ = [
  'VRM', 'VRMC_vrm', 'VRMC_materials_mtoon', 'VRMC_materials_hdr_emissiveMultiplier', 'VRMC_springBone', 'VRMC_springBone_extended_collider',
  'VRMC_springBone_limit', 'VRMC_node_constraint',
]
/** The textures of a material's extensions that those two read. */
export const TEXTURES: Record<string, readonly string[]> = {
  KHR_materials_clearcoat: ['clearcoatTexture', 'clearcoatRoughnessTexture', 'clearcoatNormalTexture'],
  KHR_materials_iridescence: ['iridescenceTexture', 'iridescenceThicknessTexture'],
  KHR_materials_sheen: ['sheenColorTexture', 'sheenRoughnessTexture'],
  KHR_materials_transmission: ['transmissionTexture'],
  KHR_materials_volume: ['thicknessTexture'],
  KHR_materials_specular: ['specularTexture', 'specularColorTexture'],
  KHR_materials_anisotropy: ['anisotropyTexture'],
  EXT_materials_bump: ['bumpTexture'],
  VRMC_materials_mtoon: ['shadeMultiplyTexture', 'shadingShiftTexture', 'matcapTexture', 'rimMultiplyTexture', 'outlineWidthMultiplyTexture', 'uvAnimationMaskTexture'],
}
/** The versions of a VRM 1 that three-vrm takes, and the one licence it takes with them. */
export const VRM_VERSIONS = ['1.0', '1.0-beta'], VRM_LICENCE = 'https://vrm.dev/licenses/1.0/'
/** The bones without which three-vrm opens no VRM. */
export const BONES = [
  'hips', 'spine', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'leftUpperArm', 'leftLowerArm', 'leftHand',
  'rightUpperArm', 'rightLowerArm', 'rightHand',
]

export type ModelFact =
  /** It cannot be opened: its shapes or its pictures are packed in a way that is not read. */
  | { is: 'packed'; with: string[] }
  /** It cannot be opened: it names itself a VRM, and the part that makes it one is damaged, not whole, or of another version. */
  | { is: 'vrm' }
  /** It cannot be opened: a VRM without bones that every VRM has. */
  | { is: 'bones'; bones: string[] }
  /** It may look wrong: it says that it needs something nobody here knows. `more`: so many that are not named. */
  | { is: 'unknown'; extensions: string[]; more?: number }
  /** It may bend otherwise: there is room for more than four bones a point, of which four are used. */
  | { is: 'weights' }

// A description may hold millions of numbers (apps/api/json.ts), and the server that asks this serves every account. So nothing
// here makes something new for each entry of a list of the file: it is gone through once, and what is not an object is passed over.
type Json = Record<string, any>
const list = (x: unknown): any[] => (Array.isArray(x) ? x : [])
const names = (x: unknown) => list(x).filter((e): e is string => typeof e === 'string')
// These names are the file's own words, and they are shown to a person and told to an agent: only what an extension can be
// called, and a handful of them, never a sentence somebody wrote into the file.
const NAME = /^[A-Za-z0-9_]{1,64}$/, NAMED = 5

/** What keeps a VRM from being opened, as three-vrm decides it; undefined for what the Studio does not open as a VRM
 *  (apps/studio/characters/is-vrm.ts asks the same). */
function vrmOf(doc: Json): ModelFact | 'sound' | undefined {
  const used = names(doc.extensionsUsed), zero = doc.extensions?.VRM
  if (!used.includes('VRMC_vrm') && !used.includes('VRM')) return
  const one = used.includes('VRMC_vrm') && VRM_VERSIONS.includes(doc.extensions?.VRMC_vrm?.specVersion) ? doc.extensions.VRMC_vrm : undefined
  const meta = one?.meta || zero?.meta, humanoid = one?.humanoid || zero?.humanoid
  if (!meta || !humanoid || (one?.meta && one.meta.licenseUrl !== VRM_LICENCE)) return { is: 'vrm' }
  // The newer kind has the bones by name, the older one in a list, where one without a name or a node is passed over.
  const bones: [unknown, unknown][] = [], named = humanoid.humanBones
  if (!one?.humanoid) {
    for (const b of list(named)) if (b?.bone != null && b.node != null && !(b.node < 0)) bones.push([b.bone, b.node])
  } else if (named && typeof named === 'object' && !Array.isArray(named)) for (const bone in named) bones.push([bone, named[bone]?.node])
  const nodes = list(doc.nodes), there = (node: unknown) => Number.isInteger(node) && nodes[node as number] != null
  const missing = BONES.filter((bone) => !bones.some(([name, node]) => name === bone && there(node)))
  if (missing.length) return { is: 'bones', bones: missing }
  return bones.every(([, node]) => there(node)) ? 'sound' : { is: 'vrm' }
}

/** The meshes that a node stands somewhere; `skinned`: those that bones bend. No other is opened. */
function standing(doc: Json, skinned = false): Json[] {
  const all = list(doc.meshes), at = new Set<number>()
  for (const n of list(doc.nodes)) if (Number.isInteger(n?.mesh) && (!skinned || n.skin !== undefined)) at.add(n.mesh)
  return [...at].map((i) => all[i]).filter(Boolean)
}
/** Whether a material of those meshes has one of these textures in a place that is read. */
function shown(doc: Json, textures: Set<number>): boolean {
  const materials = list(doc.materials), at = new Set<number>()
  for (const mesh of standing(doc)) for (const p of list(mesh.primitives)) if (Number.isInteger(p?.material)) at.add(p.material)
  const has = (of: Json | undefined, places: readonly string[]) => places.some((place) => textures.has(of?.[place]?.index))
  for (const i of at) {
    const m = materials[i], more = m?.extensions
    if (has(m?.pbrMetallicRoughness, ['baseColorTexture'])) return true
    // Without light the colour is all there is, unless it is MToon, which has that beside it for others.
    if (more?.KHR_materials_unlit && !more.VRMC_materials_mtoon) continue
    if (has(m?.pbrMetallicRoughness, ['metallicRoughnessTexture']) || has(m, ['normalTexture', 'occlusionTexture', 'emissiveTexture'])) return true
    for (const e in TEXTURES) if (has(more?.[e], TEXTURES[e])) return true
  }
  return false
}

function told(doc: Json): ModelFact[] {
  const used = names(doc.extensionsUsed), needed = names(doc.extensionsRequired), facts: ModelFact[] = []
  const packed: string[] = []
  // The loader gives up as soon as Draco is named, also where a primitive could do without.
  if (used.includes('KHR_draco_mesh_compression')) packed.push(PACKED.KHR_draco_mesh_compression)
  // A packed picture may have another one beside it, which is then used, unless the file says that it needs the packed one.
  const basis = new Set<number>(), must = needed.includes('KHR_texture_basisu')
  list(doc.textures).forEach((x, i) => {
    const e = x?.extensions
    if (e?.KHR_texture_basisu && (must || (x.source === undefined && !e.EXT_texture_webp && !e.EXT_texture_avif))) basis.add(i)
  })
  // An older VRM names its textures in a list beside the materials: there each counts.
  if (basis.size && (doc.extensions?.VRM || shown(doc, basis))) packed.push(PACKED.KHR_texture_basisu)
  if (needed.includes(PACKED_NEW)) packed.push(PACKED_NEW)
  if (packed.length) facts.push({ is: 'packed', with: packed })
  const vrm = vrmOf(doc)
  if (vrm && vrm !== 'sound') facts.push(vrm)
  const read = new Set([...READ, ...Object.keys(PACKED), PACKED_NEW, ...(vrm ? VRM_READ : [])]), unknown = [...new Set(needed)].filter((e) => !read.has(e))
  const extensions = unknown.filter((e) => NAME.test(e)).slice(0, NAMED), more = unknown.length - extensions.length
  if (unknown.length) facts.push({ is: 'unknown', extensions, ...(more && { more }) })
  if (standing(doc, true).some((m) => list(m.primitives).some((p) => p?.attributes?.WEIGHTS_1 !== undefined))) facts.push({ is: 'weights' })
  return facts
}
/** What cannot be read in the model with this description, the worst first; nothing for a sound one. A description so odd that this
 *  cannot be told says nothing: it is asked beside a save, and none may fail for it. */
export function modelFacts(doc: Json): ModelFact[] {
  try {
    return told(doc)
  } catch {
    return []
  }
}

/** The largest description that is read: the server takes none above it (apps/api/uploads.ts). */
const MOST = 16e6
/** What modelFacts() says, of a file of which `read` gives a part: twenty bytes, then the description, and nothing else. What is no GLB has
 *  nothing to say here: the save refuses it. */
export async function factsOf(read: (start: number, length: number) => Promise<ArrayBuffer>): Promise<ModelFact[]> {
  const head = new DataView(await read(0, 20))
  if (head.byteLength < 20 || head.getUint32(0, true) !== 0x46546c67 || head.getUint32(16, true) !== 0x4e4f534a) return []
  const length = head.getUint32(12, true)
  if (length > MOST) return []
  try {
    const doc = JSON.parse(new TextDecoder().decode(await read(20, length))) as unknown
    return doc && typeof doc === 'object' ? modelFacts(doc as Json) : []
  } catch {
    return []
  }
}
