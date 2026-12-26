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
  const bones: [unknown, unknown][] = one?.humanoid
    ? Object.entries((humanoid.humanBones ?? {}) as Json).map(([bone, b]) => [bone, b?.node])
    : list(humanoid.humanBones).flatMap((b): [unknown, unknown][] => (b?.bone == null || b.node == null || b.node < 0 ? [] : [[b.bone, b.node]]))
  const nodes = list(doc.nodes), there = (node: unknown) => Number.isInteger(node) && nodes[node as number] != null
  const missing = BONES.filter((bone) => !bones.some(([name, node]) => name === bone && there(node)))
  if (missing.length) return { is: 'bones', bones: missing }
  return bones.every(([, node]) => there(node)) ? 'sound' : { is: 'vrm' }
}

/** The textures that the materials of its shapes use. An older VRM keeps its own in a list beside them: there all count. */
function texturesUsed(doc: Json): Set<number> {
  const all = list(doc.textures), found = new Set<number>()
  if (doc.extensions?.VRM) return new Set(all.keys())
  const open: unknown[] = [...new Set(list(doc.meshes).flatMap((m) => list(m?.primitives).map((p) => p?.material)))].map((i) => list(doc.materials)[i as number])
  while (open.length) {
    const it = open.pop()
    if (!it || typeof it !== 'object') continue
    for (const [key, value] of Object.entries(it as Json)) {
      if (/Texture$/.test(key) && Number.isInteger(value?.index)) found.add(value.index)
      open.push(value)
    }
  }
  return found
}

function told(doc: Json): ModelFact[] {
  const used = names(doc.extensionsUsed), needed = names(doc.extensionsRequired), facts: ModelFact[] = []
  const packed: string[] = []
  // The loader gives up as soon as Draco is named, also where a primitive could do without.
  if (used.includes('KHR_draco_mesh_compression')) packed.push(PACKED.KHR_draco_mesh_compression)
  // A packed picture may have another one beside it, which is then used, unless the file says that it needs the packed one.
  const inUse = texturesUsed(doc), alone = (x: Json) => x.source === undefined && !x.extensions.EXT_texture_webp && !x.extensions.EXT_texture_avif
  if (list(doc.textures).some((x, i) => x?.extensions?.KHR_texture_basisu && inUse.has(i) && (needed.includes('KHR_texture_basisu') || alone(x)))) packed.push(PACKED.KHR_texture_basisu)
  if (needed.includes(PACKED_NEW)) packed.push(PACKED_NEW)
  if (packed.length) facts.push({ is: 'packed', with: packed })
  const vrm = vrmOf(doc)
  if (vrm && vrm !== 'sound') facts.push(vrm)
  const read = new Set([...READ, ...Object.keys(PACKED), PACKED_NEW, ...(vrm ? VRM_READ : [])]), unknown = [...new Set(needed)].filter((e) => !read.has(e))
  const extensions = unknown.filter((e) => NAME.test(e)).slice(0, NAMED), more = unknown.length - extensions.length
  if (unknown.length) facts.push({ is: 'unknown', extensions, ...(more && { more }) })
  const further = new Set([...list(doc.meshes).entries()].filter(([, m]) => list(m?.primitives).some((p) => p?.attributes?.WEIGHTS_1 !== undefined)).map(([i]) => i))
  if (further.size && list(doc.nodes).some((n) => n?.skin !== undefined && further.has(n.mesh))) facts.push({ is: 'weights' })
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
