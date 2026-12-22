/** From the repository root, set AAA_HOI_YEN_VRM to the private v2 file and run
 * node projects/studio-demo/pipelines/ta-hoi-yen/audit.mjs. Only the isolated page sees the model. */
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { launch } from '../../../../tests/lib/studio-page.mjs'
import { TA_HOI_YEN } from '../../content/characters/ta-hoi-yen.ts'

const path = process.env.AAA_HOI_YEN_VRM
if (!path) throw Error('Set AAA_HOI_YEN_VRM to ' + TA_HOI_YEN.file)
const bytes = readFileSync(path)
const hash = data => createHash('sha256').update(data).digest('hex')
if (hash(bytes) !== TA_HOI_YEN.sha256) throw Error('Unexpected VRM revision')
const out = process.argv[2] || 'work/ta-hoi-yen/00'
mkdirSync(out, { recursive: true })
const bundle = await build({
  stdin: { resolveDir: process.cwd(), contents: `
    import * as T from 'three'
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
    import { VRMLoaderPlugin } from '@pixiv/three-vrm'
    import { fitXuyenVu } from './projects/studio-demo/content/characters/ta-hoi-yen-fit'
    Object.assign(window, { T, GLTFLoader, VRMLoaderPlugin, fitXuyenVu })
  ` },
  bundle: true, write: false,
})
const browser = await launch()
try {
  const page = await browser.newPage()
  await page.route('**/*', route => route.request().url() === 'https://audit.invalid/model'
    ? route.fulfill({ body: bytes, headers: { 'Access-Control-Allow-Origin': '*' } }) : route.abort())
  await page.setContent('<base href="https://audit.invalid/">')
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const { report, images } = await page.evaluate(async () => {
    const loader = new GLTFLoader().register(parser => new VRMLoaderPlugin(parser))
    const raw = await (await fetch('https://audit.invalid/model')).arrayBuffer()
    const binOffset = new DataView(raw).getUint32(12, true) + 28
    const gltf = await loader.parseAsync(raw.slice(0), '')
    const vrm = gltf.userData.vrm
    const json = gltf.parser.json
    const spring = json.extensions.VRMC_springBone
    const scene = new T.Scene()
    scene.add(vrm.scene)
    scene.updateMatrixWorld(true)
    const position = obj => obj.getWorldPosition(new T.Vector3())
    const joint = name => vrm.humanoid.getRawBoneNode(name)
    const bounds = new T.Box3()
    const weighted = new Set()
    const meshes = []
    const dimmed = new Set()
    const feet = () => ({ L: Infinity, R: Infinity })
    const restFeet = feet()
    let maxWeightError = 0, maxInfluences = 0, maxBindError = 0
    // Three.js normalizes weights on load. Read the pinned file's packed float4s directly.
    for (const mesh of json.meshes) for (const p of mesh.primitives) {
      const attr = id => gltf.parser.getDependency('accessor', id)
      const weights = json.accessors[p.attributes.WEIGHTS_0]
      const view = json.bufferViews[weights.bufferView]
      if (weights.componentType !== 5126 || weights.type !== 'VEC4' || view.byteStride || weights.sparse)
        throw Error('Expected packed float weights')
      const w = new Float32Array(raw, binOffset + (view.byteOffset ?? 0) + (weights.byteOffset ?? 0), weights.count * 4)
      const j = await attr(p.attributes.JOINTS_0)
      if (p.attributes.WEIGHTS_1 != null) throw Error('Unexpected extra weights')
      const indices = (await attr(p.indices)).array
      const used = new Set(indices)
      const bones = new Set()
      for (const i of used) {
        let sum = 0, n = 0
        for (let k = 0; k < 4; k++) {
          const weight = w[i * 4 + k]
          if (!Number.isFinite(weight) || weight < 0) throw Error('Invalid weight')
          if (!weight) continue
          const bone = json.nodes[json.skins[0].joints[j.getComponent(i, k)]].name
          weighted.add(bone)
          bones.add(bone)
          sum += weight
          n++
        }
        maxWeightError = Math.max(maxWeightError, Math.abs(sum - 1))
        maxInfluences = Math.max(maxInfluences, n)
      }
      meshes.push({ mesh: mesh.name, vertices: used.size, triangles: indices.length / 3, bones: [...bones] })
    }
    const parts = []
    const soles = new Map()
    for (const side of ['left', 'right']) for (const part of ['Foot', 'Toes']) {
      soles.set(joint(side + part), side === 'left' ? 'L' : 'R')
    }
    const hand = new Set()
    joint('rightHand').traverse(o => { if (o.isBone) hand.add(o) })
    vrm.scene.traverse(o => {
      if (!o.isMesh) return
      o.frustumCulled = false
      for (const m of [o.material].flat()) if (m.shadeColorFactor && !dimmed.has(m)) {
        dimmed.add(m)
        m.color.multiplyScalar(.55)
        m.shadeColorFactor.multiplyScalar(.55)
      }
      if (o.isSkinnedMesh) parts.push(o)
    })
    const intersections = []
    function measure(floor, sword) {
      const point = new T.Vector3(), rest = new T.Vector3()
      const grip = { samples: 0, inside: 0, byJoint: {} }
      for (const mesh of parts) {
        const { position, skinIndex, skinWeight } = mesh.geometry.attributes
        for (const i of new Set(mesh.geometry.index.array)) {
          rest.fromBufferAttribute(position, i)
          mesh.applyBoneTransform(i, point.copy(rest))
          if (!sword) maxBindError = Math.max(maxBindError, point.distanceTo(rest))
          mesh.localToWorld(point)
          if (!sword) bounds.expandByPoint(point)
          let largest = 0
          for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i,k) > skinWeight.getComponent(i,largest)) largest = k
          const bone = mesh.skeleton.bones[skinIndex.getComponent(i,largest)]
          const side = soles.get(bone)
          if (side) floor[side] = Math.min(floor[side], point.y)
          // Conservative inner ellipse of the solid handle, excluding the end caps.
          if (sword && hand.has(bone)) {
            grip.samples++
            sword.worldToLocal(point)
            if (point.y < -.015 && point.y > -.295 && Math.hypot(point.x/.012, point.z/.009) < 1) {
              grip.inside++
              intersections.push(sword.localToWorld(point.clone()))
              grip.byJoint[bone.name] = (grip.byJoint[bone.name] ?? 0) + 1
            }
          }
        }
      }
      if (!Number.isFinite(floor.L + floor.R) || (sword && !grip.samples)) throw Error('Missing skin samples')
      return grip
    }
    measure(restFeet)
    const humanoid = Object.keys(json.extensions.VRMC_vrm.humanoid.humanBones)
    const report = {
      three: T.REVISION, meshes, materials: json.materials.map(m => m.name),
      triangles: meshes.reduce((n,m) => n+m.triangles, 0), vertices: meshes.reduce((n,m) => n+m.vertices, 0),
      joints: json.skins[0].joints.length, weighted: weighted.size, maxWeightError, maxInfluences, maxBindError,
      bounds, restFeet, rest: Object.fromEntries(humanoid.map(key => [key, position(joint(key)).toArray()])),
      morphs: json.meshes.flatMap(m => m.extras?.targetNames ?? []), animations: gltf.animations.map(a => a.name),
      springs: spring.springs.map(s => ({ name:s.name, nodes:s.joints.map(j => json.nodes[j.node].name) })),
      colliders: spring.colliders.map(c => json.nodes[c.node].name),
    }
    const renderer = new T.WebGLRenderer({ antialias:true, alpha:true })
    const light = (x,y,z,color,intensity) => {
      const l = new T.DirectionalLight(color,intensity)
      l.position.set(x,y,z)
      scene.add(l)
    }
    scene.add(new T.HemisphereLight(0xe9edff,0xffe0f3,1.28))
    light(-.6,1,1,0xfff4ed,2.15)
    light(1,.2,.6,0x9cbcff,.8)
    light(.2,.45,-1,0xc3ddff,2)
    const images = {}
    function sheet(name, title, views) {
      const canvas = document.createElement('canvas')
      canvas.width = views.reduce((n,v) => n+v[0], 0)
      canvas.height = 720
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#151929'
      ctx.fillRect(0,0,canvas.width,720)
      ctx.fillStyle = '#e0e7ff'
      ctx.font = '600 23px Segoe UI'
      ctx.fillText('Tạ Hồi Yến    /    ' + title, 28, 38)
      let left = 0
      for (const [width,label,center,eye,height,markers] of views) {
        const half = height/2, extent = half*width/600
        const cam = new T.OrthographicCamera(-extent, extent, half, -half, .01, 10)
        cam.position.copy(center).add(new T.Vector3(...eye))
        cam.lookAt(center)
        const bg = ctx.createRadialGradient(left+width/2,325,10,left+width/2,325,455)
        bg.addColorStop(0,'#676e89')
        bg.addColorStop(1,'#2a3049')
        ctx.fillStyle = bg
        ctx.fillRect(left+1,60,width-2,600)
        renderer.setSize(width*2,1200)
        renderer.render(scene,cam)
        ctx.drawImage(renderer.domElement,left,60,width,600)
        for (const marker of markers ?? []) {
          const ndc = marker.clone().project(cam)
          ctx.beginPath()
          ctx.arc(left + (1+ndc.x)*width/2, 60 + (1-ndc.y)*300, 3, 0, Math.PI*2)
          ctx.fillStyle = '#ffbf62'
          ctx.fill()
          ctx.strokeStyle = '#65352e'
          ctx.stroke()
        }
        ctx.fillStyle = '#c6d2fb'
        ctx.font = '500 19px Segoe UI'
        ctx.fillText(label,left+24,695)
        left += width
      }
      images[name] = canvas.toDataURL().split(',')[1]
    }
    const center = bounds.getCenter(new T.Vector3())
    const h = bounds.getSize(new T.Vector3()).y * 1.1
    sheet('rest','VRM v2    ·    Tư thế gốc',[
      [600,'Chính diện',center,[0,0,4],h],
      [290,'Nghiêng phải',center,[-4,0,0],h],
      [600,'Phía sau',center,[0,0,-4],h],
    ])
    fitXuyenVu(vrm)
    vrm.springBoneManager?.reset()
    vrm.update(0)
    scene.updateMatrixWorld(true)
    const sword = scene.getObjectByName('XuyenVu')
    const socket = key => position(sword.getObjectByName('Socket_'+key))
    const grip = socket('Hand_R')
    const fitFeet = feet()
    report.fit = { fitFeet, grip: measure(fitFeet,sword), parent:sword.parent.name,
      right: grip, left:socket('Hand_L'), base:socket('Weapon_Base'), tip:socket('Weapon_Tip') }
    sheet('fit','Xuyên Vũ    ·    Tư thế thử hiện có',[
      [654,'Toàn thân',new T.Vector3(.15,center.y,0),[0,0,4],h],
      [480,'Tay phải  /  mặt trước',grip,[.15,.3,2],.32],
      [480,'Tay phải  /  mặt sau',grip,[-.3,-.6,-2],.32],
    ])
    const rear = [660,'Mặt trong bàn tay phải',grip,[-.3,-.6,-2],.205]
    sheet('contact','Xuyên Vũ    ·    Kiểm tra tay cầm',[
      rear, [660, intersections.length + ' điểm nằm trong lõi chuôi kiếm', ...rear.slice(2), intersections],
    ])
    renderer.dispose()
    return {report, images}
  })
  report.source = TA_HOI_YEN.sha256
  report.images = {}
  for (const [name,data] of Object.entries(images)) {
    const png = Buffer.from(data, 'base64')
    report.images[name] = hash(png)
    writeFileSync(out + '/' + name + '.png', png)
  }
  writeFileSync(out + '/audit.json', JSON.stringify(report,null,2))
  const { meshes, rest, springs, morphs, ...summary } = report
  console.log(summary, { mapped:Object.keys(rest).length, springs:springs.length, morphs:morphs.length })
} finally {
  await browser.close()
}
