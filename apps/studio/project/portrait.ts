// The picture of a model for the library (docs/planning/model-library.md, M1): the whole body from the front, turned a
// little, on nothing, so the card's own ground shows in both themes. Drawn once in a small WebGL context of its own that
// is given back at once: nothing of the stage behind the window is touched. Loaded only when there is one to draw.
import * as T from 'three'
import { VRMUtils } from '@pixiv/three-vrm'
import { isVrm } from '../characters/is-vrm'
import { loadVrm, vrmLoader } from '../characters/vrm'

const W = 384,
  H = 512
/** How far the camera stands to the model's left, and above it. */
const YAW = 0.42,
  PITCH = 0.06
const MARGIN = 1.05

/** The model of a GLB or VRM file, standing: a VRM with its arms down, a GLB in the first frame of its idle clip. */
async function standing(bytes: ArrayBuffer): Promise<T.Object3D> {
  if (isVrm(bytes)) {
    const vrm = await loadVrm(bytes)
    // A VRM 0.x is turned round as a whole, so its bones turn the other way.
    const arm = vrm.meta.metaVersion === '0' ? 1.15 : -1.15
    vrm.humanoid.getNormalizedBoneNode('leftUpperArm')?.rotation.set(0, 0, arm)
    vrm.humanoid.getNormalizedBoneNode('rightUpperArm')?.rotation.set(0, 0, -arm)
    vrm.scene.updateMatrixWorld(true)
    vrm.springBoneManager?.reset()
    // Hair and skirt come to rest.
    for (let i = 0; i < 30; i++) vrm.update(1 / 30)
    return vrm.scene
  }
  const gltf = await vrmLoader().parseAsync(bytes, '')
  const clip = gltf.animations.find((a) => /idle|stand|wait/i.test(a.name)) ?? gltf.animations[0]
  if (clip) {
    const mixer = new T.AnimationMixer(gltf.scene)
    mixer.clipAction(clip).play()
    mixer.update(0)
  }
  return gltf.scene
}

/** A camera that holds the whole of `box`. */
function framed(box: T.Box3) {
  const camera = new T.PerspectiveCamera(24, W / H, 0.01, 1000)
  const back = new T.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH))
  const right = new T.Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  const tall = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
  const middle = box.getCenter(new T.Vector3())
  const corner = new T.Vector3()
  let far = 0
  for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(middle)
    far = Math.max(far, corner.dot(back) + (Math.max(Math.abs(corner.dot(up)), Math.abs(corner.dot(right)) / camera.aspect) * MARGIN) / tall)
  }
  camera.position.copy(middle).addScaledVector(back, far)
  camera.lookAt(middle)
  camera.near = far / 100
  camera.far = far * 10
  camera.updateProjectionMatrix()
  return camera
}

/** Throws when the file cannot be read or shows nothing. */
export async function portrait(bytes: ArrayBuffer): Promise<Blob> {
  const model = await standing(bytes)
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  try {
    model.updateMatrixWorld(true)
    const box = new T.Box3().setFromObject(model, true)
    if (box.isEmpty()) throw Error('EMPTY_MODEL')
    const scene = new T.Scene()
    const camera = framed(box)
    // White light: one lamp over the camera's left, and a sky that is half as bright from below.
    const key = new T.DirectionalLight(undefined, Math.PI)
    key.position.copy(camera.position).add(new T.Vector3(-1, 1, 0).multiplyScalar(camera.position.length() / 3))
    key.target.position.copy(box.getCenter(new T.Vector3()))
    scene.add(model, key, key.target, new T.HemisphereLight(undefined, new T.Color().setScalar(0.5), 1))
    renderer.setPixelRatio(1)
    renderer.setSize(W, H, false)
    renderer.render(scene, camera)
    // Read in the same task as the drawing: the context keeps no picture after it.
    return await new Promise<Blob>((done, fail) => renderer.domElement.toBlob((b) => (b ? done(b) : fail(Error('NO_PICTURE'))), 'image/webp', 0.86))
  } finally {
    VRMUtils.deepDispose(model)
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
