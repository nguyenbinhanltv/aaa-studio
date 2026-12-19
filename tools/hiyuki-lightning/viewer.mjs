import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { stage } from './stage.mjs'
import { create } from './lightning.mjs'
import { sample, hits } from './score.mjs'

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
  window.modelUrl || 'Hiyuki-Lightning.glb',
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
    for (let f = 0; f <= 326; f++) {
      pose(f)
      trace.push([anchor.getWorldPosition(V()), anchor.localToWorld(V(0, 0.794, 0))])
    }
    const fx = create(trace)
    scene.add(fx.root)
    const moves = [
      [0, -3.88, 1.76, 2.43, 0.76, 0.97],
      [31, -3.94, 1.57, 2.29, 0.76, 1.1],
      [43, -4.53, 1.94, 2.32, 0.85, 1.16],
      [76, -4.11, 2.07, 1.97, 0.98, 1.05],
      [117, -4.55, 1.58, 1.48, 1.24, 1.24],
      [135, -4.9, 1.62, 1.18, 1.47, 1.42],
      [150, -5.63, 1.94, 1.56, 1.64, 1.49],
      [165, -5.78, 2.31, 2.88, 2.22, 1.38],
      [194, -4.43, 1.82, 3.54, 2.22, 0.92],
      [233, -4.39, 1.52, 3.65, 2.1, 0.88],
      [282, -3.15, 1.51, 3.77, 1.91, 0.96],
      [326, -2.89, 1.44, 3.89, 1.75, 0.86],
    ]
    function seek(f, view = 'cinema', effects = true, miss = false) {
      f = Math.max(0, Math.min(325.999, f))
      pose(f)
      update(f, model, miss)
      let [x, y, z, focus, aim] = sample(moves, f)
      const shake = effects
        ? hits.reduce((v, h) => v + (f < h ? 0 : (h === 157 ? 0.088 : 0.035) * Math.exp(-(f - h) * 0.35)), 0)
        : 0
      if (view === 'side') {
        x = -5.3
        y = 1.28
        z = 1.58
        focus = 1.58
        aim = 1.28
      }
      if (view === 'high') {
        x = -4.7
        y = 3.35
        z = -0.65
        focus = 1.55
        aim = 0.94
      }
      if (view === 'front') {
        x = -1.84
        y = 1.94
        z = 5.36
        focus = 1.21
        aim = 1.15
      }
      camera.position.set(x, y, z)
      camera.lookAt(0, aim + shake * Math.cos(f * 2.12), focus + shake * Math.sin(f * 2.6))
      fx.seek(f, { outcome: miss ? 'miss' : 'hit', cancelAt: effects ? Infinity : 0 })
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
      hi = 326,
      raf = 0
    const audio = $('audio'),
      play = $('#play'),
      scrub = $('input')
    const sync = () => {
      audio.currentTime = Math.max(lo, frame) / 60
      if (playing && !audio.muted)
        audio.play().catch(() => {
          audio.muted = true
        })
      else audio.pause()
    }
    function draw() {
      seek(frame, $('#view').value, $('#fx').checked, !$('#target').checked)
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
      ;[lo, hi] = [
        [0, 326],
        [0, 51],
        [51, 94],
        [94, 145],
        [145, 326],
      ][e.target.selectedIndex]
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
    $('#target').onchange = () => {
      audio.src = $('#target').checked ? window.mixUrl : window.airUrl
      audio.playbackRate = +$('#speed').value
      sync()
      draw()
    }
    $('#view').onchange = $('#fx').onchange = draw
    window.onresize = () => {
      size()
      draw()
    }
    window.onkeydown = (e) => {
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
