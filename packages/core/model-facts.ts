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
/** Those that three-vrm reads in a VRM. */
export const VRM_READ = [
  'VRM', 'VRMC_vrm', 'VRMC_materials_mtoon', 'VRMC_materials_hdr_emissiveMultiplier', 'VRMC_springBone', 'VRMC_springBone_extended_collider',
  'VRMC_springBone_limit', 'VRMC_node_constraint',
]
/** The bones without which three-vrm opens no VRM. */
export const BONES = [
  'hips', 'spine', 'head', 'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'leftUpperArm', 'leftLowerArm', 'leftHand',
  'rightUpperArm', 'rightLowerArm', 'rightHand',
]

export type ModelFact =
  /** It cannot be opened: its shapes or its pictures are packed in a way that is not read. */
  | { is: 'packed'; with: string[] }
  /** It cannot be opened: a VRM without bones that every VRM has. */
  | { is: 'bones'; bones: string[] }
  /** It may look wrong: it says that it needs something nobody here knows. */
  | { is: 'unknown'; extensions: string[] }
  /** It may bend otherwise: points that hang on more than four bones, of which four are used. */
  | { is: 'weights' }

type Json = Record<string, any>
const list = (x: unknown): any[] => (Array.isArray(x) ? x : [])
const names = (x: unknown) => list(x).filter((e): e is string => typeof e === 'string')

/** The bones that a VRM names, each at a node that is there; none for what is no VRM. */
function bonesOf(doc: Json): Set<string> | undefined {
  const at = (node: unknown) => list(doc.nodes)[node as number] != null
  const one = doc.extensions?.VRMC_vrm, zero = doc.extensions?.VRM
  if (one && names(doc.extensionsUsed).includes('VRMC_vrm') && one.humanoid)
    return new Set(Object.entries((one.humanoid.humanBones ?? {}) as Json).flatMap(([bone, b]) => (at(b?.node) ? [bone] : [])))
  if (zero?.humanoid) return new Set(list(zero.humanoid.humanBones).flatMap((b) => (at(b?.node) ? [String(b.bone)] : [])))
}

/** What cannot be read in the model with this description, the worst first; nothing for a sound one. */
export function modelFacts(doc: Json): ModelFact[] {
  const used = names(doc.extensionsUsed), needed = names(doc.extensionsRequired), facts: ModelFact[] = []
  const packed: string[] = []
  // The loader gives up as soon as Draco is named, also where a primitive could do without.
  if (used.includes('KHR_draco_mesh_compression')) packed.push(PACKED.KHR_draco_mesh_compression)
  // A packed picture may have a plain one beside it, which is then used, unless the file says that it needs the packed one.
  if (list(doc.textures).some((x) => x?.extensions?.KHR_texture_basisu && (needed.includes('KHR_texture_basisu') || x.source === undefined))) packed.push(PACKED.KHR_texture_basisu)
  if (packed.length) facts.push({ is: 'packed', with: packed })
  const bones = bonesOf(doc), missing = bones ? BONES.filter((b) => !bones.has(b)) : []
  if (missing.length) facts.push({ is: 'bones', bones: missing })
  const read = new Set([...READ, ...Object.keys(PACKED), ...(bones ? VRM_READ : [])]), extensions = [...new Set(needed)].filter((e) => !read.has(e))
  if (extensions.length) facts.push({ is: 'unknown', extensions })
  if (list(doc.meshes).some((m) => list(m?.primitives).some((p) => p?.attributes?.WEIGHTS_1 !== undefined || p?.attributes?.JOINTS_1 !== undefined))) facts.push({ is: 'weights' })
  return facts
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
