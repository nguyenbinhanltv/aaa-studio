import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { stage } from './stage.mjs'
import { create } from './water.mjs'
import { sample, hits, body, clips } from './score.mjs'

const $ = (s) => document.querySelector(s)
const renderer = new T.WebGLRenderer({ antialias: true, canvas: $('canvas'), preserveDrawingBuffer: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 16 / 9, 0.05, 95),
  V = (...a) => new T.Vector3(...a)
const update = stage(scene)
const q = new URLSearchParams(location.search)
const size = () => {
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
size()
new GLTFLoader().load(
  window.modelUrl || 'Hiyuki-Water.glb',
  (g) => {
    const model = g.scene
    scene.add(model)
    model.traverse((o) => {
      if (o.isMesh) {
        o.frustumCulled = false
        o.castShadow = true
        o.receiveShadow = false
      }
    })
    // Reflected skylight on the dark blade keeps its rotation readable even in the clean view.
    model.getObjectByName('katana').traverse((o) => {
      if (o.isMesh) {
        const m = (o.material = o.material.clone())
        m.emissive.setHex(0x82a8b9)
        m.emissiveIntensity = 0.83
      }
    })
    const mixer = new T.AnimationMixer(model)
    const act = mixer.clipAction(g.animations[0]).setLoop(T.LoopOnce, 1)
    act.clampWhenFinished = true
    act.play()
    const anchor = model.getObjectByName('katana_gripR'),
      trace = []
    function pose(f) {
      act.paused = false
      act.time = f / 60
      mixer.update(0)
      model.updateMatrixWorld(true)
    }
    for (let f = 0; f <= 1080; f++) {
      pose(f)
      trace.push([
        anchor.getWorldPosition(V()),
        anchor.localToWorld(V(-0.00025947, 0.7942165, -0.1604652)),
        anchor.localToWorld(V(0, 0.397, -0.055)),
      ])
    }
    const fx = create(trace)
    scene.add(fx.root)
    // frame, target x/y/z, horizontal camera bearing, elevation, distance
    const moves = [
      [0, -0.04, 1.05, 0, 0.21, 0.48, 6.85],
      [78, -0.03, 1.02, 0, 0.08, 0.41, 5.96],
      [136, 0, 1.17, 0.1, -0.09, 0.28, 4.55],
      [236, 0, 1.09, 0.19, 0.25, 0.23, 4.21],
      [287, 0.11, 1.19, 0.16, 0.44, 0.24, 4.69],
      [316, -0.12, 1.4, -0.33, 0.39, 0.41, 6.87],
      [342, -0.22, 0.96, -0.32, 0.36, 0.51, 7.02],
      [380, -0.27, 0.91, -0.25, 0.21, 0.56, 7.32],
      [443, -0.02, 0.72, -0.24, -0.29, 0.5, 7.44],
      [490, 0.02, 0.84, -0.12, -0.39, 0.62, 7.66],
      [518, 0.03, 0.82, 1.59, -0.27, 0.68, 8.81],
      [539, -0.21, 0.85, 3.18, -0.15, 0.58, 8.33],
      [560, 0.23, 0.93, 3.83, 0.06, 0.51, 8.65],
      [578, 1.45, 1.22, 4.18, -0.26, 0.45, 8.39],
      [599, 2.13, 2.48, 4.68, 0.12, 0.26, 8.27],
      [629, 2.1, 2.4, 5.26, 0.16, 0.25, 7.93],
      [646, 2.03, 1.97, 6.75, 0.04, 0.41, 9.65],
      [659, 2.04, 1.59, 7.85, -0.1, 0.47, 10.52],
      [697, 2, 1.18, 7.96, 0.06, 0.64, 9.56],
      [742, 2, 0.79, 7.97, -0.36, 0.57, 8.1],
      [812, 2.11, 0.69, 7.98, -0.58, 0.32, 5.76],
      [880, 2.09, 0.78, 7.94, -0.47, 0.24, 4.93],
      [922, 2.2, 1.05, 7.9, -0.23, 0.22, 4.61],
      [1003, 2.16, 0.96, 7.91, 0.29, 0.38, 5.84],
      [1080, 2.16, 0.98, 7.91, 0.4, 0.46, 6.84],
    ]
    // Source framing. Each key fixes one stage point to its measured pixel at 720p.
    // Solve camera targets once, then interpolate in world space to keep the lens off the rig.
    const ref = [
      [0, 0,.92,0,605,373,8.53], [149,0,.9,0,600,374,8.55],
      [288,0,.86,0,594,373,8.72], [314,-.13,1.14,-.22,570,337,8.87],
      [342,-.22,.47,-.62,545,337,8.83], [395,-.21,.47,-.62,538,339,8.96],
      [460,-.21,.47,-.62,526,314,9.14], [490,-.21,.46,-.62,515,289,9.28],
      [510,.46,.63,.32,597,283,9.53], [524,.35,.69,2.07,565,320,9.67],
      [534,-1.55,.56,2.91,339,370,9.66], [545,-1.52,.56,3.15,324,363,9.76],
      [555,.73,.69,3.85,615,383,9.93], [569,2.01,.61,3.99,736,384,10.22],
      [578,2.32,.74,4.16,742,357,10.6], [591,2.4,2.46,4.52,706,202,10.89],
      [609,2.24,2.71,4.85,679,201,10.9], [635,2.01,2.56,5.31,643,197,10.88],
      [645,1.96,1.99,6.74,628,304,10.77], [653,2.04,.66,7.88,706,463,10.38],
      [662,2.05,.43,7.98,705,441,10.29], [681,2.05,.43,7.98,666,406,10.41],
      [728,2.05,.44,7.98,629,386,10.42], [789,2.05,.46,7.98,645,383,9.81],
      [842,2.05,.48,7.98,662,392,9.4], [949,2.17,.92,7.95,654,370,9.27],
      [1080,2.17,.92,7.95,644,369,9.27],
    ].map(([frame,x,y,z,u,v,r])=>{
      const pitch=0.55, unit = r * Math.tan(17*Math.PI/180)/360
      return [frame, x+(640-u)*unit, y+(v-360)*unit*Math.cos(pitch), z-(v-360)*unit*Math.sin(pitch),0,pitch,r]
    })
    function seek(f, view = 'cinema', effects = true, miss = false) {
      f = Math.max(0, Math.min(1079.999, f))
      pose(f)
      update(f, model, miss)
      let [x, y, z, theta, pitch, r] = sample(view === 'profile' ? ref : moves, f)
      const shake =
        effects && view !== 'profile'
          ? hits.reduce(
              (a, h) => a + (f < h ? 0 : (h === 656 ? 0.079 : 0.035) * Math.exp(-(f - h) * 0.21)),
              0,
            )
          : 0
      if (view === 'side' || view === 'front') {
        const p = model.getObjectByName('hips').getWorldPosition(V())
        x = p.x
        z = p.z
        y = Math.max(1.25, p.y * 0.73 + 0.48)
        theta = view === 'side' ? -1.18 : 0
        pitch = 0.21
        r = 7.97
      }
      if (view === 'high') {
        pitch = 1.25
        theta = 0.01
        r = 10.9
      }
      camera.position.set(
        x + r * Math.cos(pitch) * Math.sin(theta),
        y + Math.sin(pitch) * r,
        z + r * Math.cos(pitch) * Math.cos(theta),
      )
      camera.lookAt(x + shake * Math.sin(f * 2.31), y + shake * Math.cos(f * 2.6), z)
      fx.seek(f, {
        outcome: miss ? 'miss' : 'hit',
        cancelAt: effects ? Infinity : 0,
        core: effects === 'core',
      })
      renderer.render(scene, camera)
    }
    window.seek = seek
    window.stats = () => renderer.info.render
    window.trace = trace
    if (q.has('capture')) {
      seek(0)
      return
    }
    let frame = 0,
      playing = false,
      last = 0,
      lo = 0,
      hi = 1080,
      raf = 0
    const audio = $('audio'),
      play = $('#play'),
      scrub = $('input')
    const original = $('#original')
    if (original) {
      for (const option of [...$('#view').options]) if (!['profile'].includes(option.value)) option.remove()
      $('#view').value = 'profile'
      $('#speed').value = '.5'
      audio.playbackRate = 0.5
      $('#fx').checked = true
    }
    const sync = () => {
      audio.currentTime = Math.max(lo, frame) / 60
      if (playing && !audio.muted)
        audio.play().catch(() => {
          audio.muted = true
        })
      else audio.pause()
    }
    function draw() {
      const f = original ? Math.min(hi - 1, Math.floor(frame + 0.0001)) : frame
      if (original) {
        const i = f
        if (original.dataset.index !== String(i)) {
          original.dataset.index = i
          original.src = 'data:image/jpeg;base64,' + window.pairs[i]
        }
      }
      seek(f, $('#view').value, $('#fx').checked, !$('#target').checked)
      scrub.value = frame
      $('#counter').textContent = 'F' + String(Math.floor(frame + 0.0001)).padStart(3, '0')
    }
    function loop(t) {
      if (!playing) return
      frame += Math.max(0, Math.min(100, t - last)) * 0.06 * audio.playbackRate
      last = t
      if (!audio.paused && !audio.muted && !audio.seeking && audio.currentTime * 60 > lo + 0.001)
        frame = audio.currentTime * 60
      if (frame >= hi || audio.ended) {
        frame = lo
        sync()
      }
      draw()
      raf = requestAnimationFrame(loop)
    }
    play.onclick = () => {
      playing = !playing
      play.textContent = playing ? 'Tạm dừng' : 'Phát'
      sync()
      cancelAnimationFrame(raf)
      if (playing) {
        last = performance.now()
        raf = requestAnimationFrame(loop)
      }
    }
    $('#clip').onchange = (e) => {
      ;[, lo, hi] = clips[e.target.selectedIndex]
      scrub.min = lo
      scrub.max = hi - 1
      frame = lo
      sync()
      draw()
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) play.click()
    })
    scrub.oninput = () => {
      frame = +scrub.value
      sync()
      draw()
    }
    $('#speed').onchange = (e) => {
      audio.playbackRate = +e.target.value
      sync()
    }
    $('#sound').onclick = () => {
      audio.muted = !audio.muted
      $('#sound').textContent = audio.muted ? 'Bật tiếng' : 'Tắt tiếng'
      sync()
    }
    $('#voice').onchange = () => {
      audio.src = $('#voice').checked ? window.mixUrl : window.airUrl
      audio.playbackRate = +$('#speed').value
      sync()
      draw()
    }
    $('#target').onchange = $('#view').onchange = $('#fx').onchange = draw
    window.onresize = () => {
      size()
      draw()
    }
    window.onkeydown = (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault()
        if (playing) play.click()
        frame = Math.min(hi - 1, Math.max(lo, Math.floor(frame + 0.0001) + (e.code === 'ArrowLeft' ? -1 : 1)))
        sync()
        draw()
      }
      if (e.code === 'Space') {
        e.preventDefault()
        play.click()
      }
    }
    draw()
    $('#loading').remove()
    play.disabled = false
  },
  undefined,
  (e) => {
    console.error(e)
    $('#loading').textContent = 'Không mở được GLB'
  },
)
