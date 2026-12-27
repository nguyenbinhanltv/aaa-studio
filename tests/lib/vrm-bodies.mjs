// The sample VRM of the Character workshop (packages/avatar/sample-vrm.mjs) with another body: every joint and every spot of
// the skin goes where `to` puts it. For the tests of motions that are solved on each body anew.
import { sampleVRM } from '../../packages/avatar/sample-vrm.mjs'
import { chunks, join } from './vrm-kinds.mjs'

/** `to(place, bone)`: where a place of the world goes, [x, y, z] in metres; `bone` carries the spot of skin, and is null for a
 *  joint itself. The file's nodes are moved only, never turned, and one bone carries each spot. */
export function bodyVRM(to, options = {}) {
  const { json, bin } = chunks(sampleVRM(options)),
    world = [],
    visit = (i, at) => {
      const node = json.nodes[i], here = (node.translation ?? [0, 0, 0]).map((x, k) => x + at[k])
      world[i] = here
      const now = to([...here], null), above = to([...at], null)
      if (node.skin === undefined && i) node.translation = now.map((x, k) => x - above[k])
      for (const child of node.children ?? []) visit(child, here)
    },
    view = (a) => json.bufferViews[json.accessors[a].bufferView].byteOffset
  visit(0, [0, 0, 0])
  const [skin] = json.skins
  skin.joints.forEach((joint, i) => to([...world[joint]], null).forEach((x, k) => bin.writeFloatLE(-x, view(skin.inverseBindMatrices) + (i * 16 + 12 + k) * 4)))
  for (const { primitives } of json.meshes)
    for (const { attributes } of primitives) {
      const a = json.accessors[attributes.POSITION], at = view(attributes.POSITION), all = []
      for (let i = 0; i < a.count; i++) {
        const place = [0, 1, 2].map((k) => bin.readFloatLE(at + (i * 3 + k) * 4)),
          bone = json.nodes[skin.joints[bin.readUInt16LE(view(attributes.JOINTS_0) + i * 8)]].name,
          now = to(place, bone)
        now.forEach((x, k) => bin.writeFloatLE(x, at + (i * 3 + k) * 4))
        all.push(now)
      }
      a.min = [0, 1, 2].map((k) => Math.fround(Math.min(...all.map((p) => p[k]))))
      a.max = [0, 1, 2].map((k) => Math.fround(Math.max(...all.map((p) => p[k]))))
    }
  return join(json, bin)
}

/** Legs longer by a third, and all above them higher. */
export const longer = ([x, y, z]) => [x, y < 0.88 ? y * (4 / 3) : y + 0.88 / 3, z]
/** A trunk so wide that a hand on the hip goes into it, a wave goes round it with a jerk and the arms of a bow too. The walks,
 *  runs, seats and the jump still do. */
export const wide = ([x, y, z], bone) => (/Hips|Spine|Chest/.test(bone ?? '') ? [x * 1.8, y, z * 1.8] : [x, y, z])
/** All joints of an arm in one spot: a skeleton that opens and that no written motion can be solved for. */
export const noArms = ([x, y, z]) => (Math.abs(x) > 0.16 && y > 1.2 ? [Math.sign(x) * 0.16, 1.34, 0] : [x, y, z])
/** The hair down to 30 cm under the floor. */
export const braided = ([x, y, z], bone) => (/Hair/.test(bone ?? '') || (bone === null && z < -0.085 && y > 1.2) ? [x, 1.6 - (1.6 - y) * 5.6, z] : [x, y, z])
