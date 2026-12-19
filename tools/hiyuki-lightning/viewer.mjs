import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { stage } from './stage.mjs'
import { create } from './lightning.mjs'
import { sample, hits, body } from './score.mjs'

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
    // Reflected skylight on the dark blade keeps its rotation readable even in the clean view.
    model.getObjectByName('katana').traverse((o) => {
      if (o.isMesh) {
        const m = (o.material = o.material.clone())
        m.emissive.setHex(0x85b5e4)
        m.emissiveIntensity = 1.15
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
      [65, -4.73, 2.48, 1.8, 0.92, 1.01],
      [76, -4.82, 2.43, 1.48, 0.96, 1.06],
      [89, -5.18, 2.86, 0.89, 1.26, 1.26],
      [100, -5.13, 2.78, 0.62, 1.41, 1.11],
      [114, -5.42, 2.72, 0.31, 1.61, 1.32],
      [126, -5.46, 2.84, 0.29, 1.75, 1.26],
      [139, -5.69, 3.25, 0.64, 2.07, 1.69],
      [151, -5.67, 3.33, 1.54, 2.29, 1.79],
      [160, -5.91, 3.48, 2.42, 2.62, 1.54],
      [171, -5.43, 3.1, 2.93, 2.81, 1.19],
      [194, -4.65, 2.33, 4.37, 2.97, 0.92],
      [233, -4.39, 1.77, 4.48, 2.84, 0.86],
      [282, -3.4, 1.55, 4.63, 2.63, 0.91],
      [326, -3.16, 1.47, 4.64, 2.49, 0.87],
    ]
    function seek(f, view = 'cinema', effects = true, miss = false) {
      f = Math.max(0, Math.min(325.999, f))
      pose(f)
      update(f, model, miss)
      let [x, y, z, focus, aim] = sample(moves, f)
      const shake = effects
        ? hits.reduce((v, h) => v + (f < h ? 0 : (h === 158 ? 0.088 : 0.035) * Math.exp(-(f - h) * 0.35)), 0)
        : 0
      if (view === 'side') {
        x = -6.51
        y = 1.28
        z = 1.98
        focus = 1.98
        aim = 1.67
      }
      if (view === 'high') {
        x = -6.01
        y = 3.82
        z = -0.65
        focus = 1.55
        aim = 1.59
      }
      if (view === 'front') {
        x = -1.84
        y = 1.94
        z = 7.95
        focus = 1.21
        aim = 1.66
      }
      // Match the two elevated reference cameras with a long lens and the same clock.
      const study = view.startsWith('oblique') || view.startsWith('profile')
      if (study) {
        const theta = view.startsWith('oblique') ? 0.61 : 0
        const travel = sample(body, f)[0]
        x = -10.08 * Math.cos(theta)
        focus = travel + 0.37
        y = 8.37
        z = focus + 10.08 * Math.sin(theta)
        aim = 1.17
      }
      const rising = T.MathUtils.smoothstep(f, 125, 137) * (1 - T.MathUtils.smoothstep(f, 155, 166))
      if (study) aim += 0.54 * rising
      if (view === 'cinema') aim += 0.115 * rising
      camera.fov = study ? 18.4 : view === 'front' ? 38 : 35.6
      camera.updateProjectionMatrix()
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
    const original = $('#original')
    if (original) {
      for (const option of [...$('#view').options])
        if (!['oblique', 'profile'].includes(option.value)) option.remove()
      $('#view').value = 'profile'
      $('#speed').value = '.5'
      audio.playbackRate = 0.5
      $('#fx').checked = false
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
        const i = f + ($('#view').value === 'profile' ? 326 : 0)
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
