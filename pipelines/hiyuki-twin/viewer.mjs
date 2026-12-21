import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { stage } from './stage.mjs'
import {create} from 'effect-kit'
import {sample} from '../../projects/studio-demo/content/effects/hiyuki-twin/curve.mjs'
import * as score from 'score-kit'
const {hits,clips,length,source}=score
const jade=source>0 || score.newSkill && score.length===250

const $ = (s) => document.querySelector(s)
const renderer = new T.WebGLRenderer({ antialias: true, canvas: $('canvas'), preserveDrawingBuffer: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(34, 16 / 9, 0.05, 95),
  V = (...a) => new T.Vector3(...a)
const update = stage(scene,jade)
const q = new URLSearchParams(location.search)
const size = () => {
  renderer.setSize(innerWidth, innerHeight, false)
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
size()
new GLTFLoader().load(
  window.modelUrl || 'Hiyuki.glb',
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
        m.emissive.setHex(0xb9c4d3)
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
    for (let f = 0; f <= length; f++) {
      pose(f)
      trace.push([
        anchor.getWorldPosition(V()),
        anchor.localToWorld(V(-0.00025947, 0.7942165, -0.1604652)),
        anchor.localToWorld(V(0, 0.397, -0.055)),
      ])
    }
    const fx = create(trace)
    scene.add(fx.root)
    function seek(f,view='profile',effects=true) {
      f=Math.max(0,Math.min(length-.001,f))
      pose(f)
      const p=model.getObjectByName('hips').getWorldPosition(V())
      update(p)
      const clock=f+source
      let x=0,y=.77,z=p.z,theta=0,pitch=.44,r=10
      if(!jade){
        y=f<78?.71:f<170?.79:f<197?.66:.87
        pitch=f<78?.327:f<170?.485:f<197?.321:.45
        r=f<78?4.88:f<170?9.22:f<197?4.45:10.28
        z=f<78?.01:f<170?p.z+.2:f<197?1.21:1.87
        x=f>=78&&f<170?-.28:0
      }else{
        r=clock<609?11.75:clock<826?11.11:10.84
        theta=.09*Math.sin(f*.008);pitch=.622;y=.74
      }
      if(view==='cinema'){
        ;[theta,pitch,r,y]=sample(jade?[
          [0,-.46,.24,4.2,.89],[160,.21,.34,5.84,.89],[206,.27,.47,8.49,1],
          [305,-.27,.46,8.55,1],[362,-.37,.66,10.61,.81],[429,.19,.35,5.07,.91],
          [493,.53,.18,7.28,1.24],[569,.02,.24,8.72,1.29],[599,-.1,.48,10.9,1.12],
          [655,-.55,.44,10.47,1.21],[688,.17,.52,11.51,.92],[752,.35,.33,9.63,.77],[910,-.31,.19,4.58,.99],[992,-.56,.21,4.6,.91]
        ]:[
          [0,.21,.22,3.37,.89],[65,.08,.23,3.91,.79],[83,.15,.4,8.3,.76],
          [126,-.15,.443,8.5,.99],[161,.04,.316,8.42,.89],[178,-.45,.249,5.13,.77],
          [195,-.38,.23,4.81,.71],[208,.08,.39,9.5,.78],[237,.14,.36,8.74,.78],
          [275,.33,.24,6.01,.9],[301,.32,.21,4.49,1.02],[379,-.23,.28,5.59,.87],[425,-.32,.26,5.87,.86]
        ],f);x=p.x;z=p.z+.15
      }
      if(view==='side'||view==='front'){x=p.x;z=p.z;y=Math.max(.94,p.y*.8+.43);theta=view==='side'?-1.0:0;pitch=.19;r=5.82}
      if(view==='high'){theta=.13;pitch=1.21;r=11.3}
      if(score.shots && (view==='profile'||view==='cinema')){
        const shot=score.shots[view].find(([end])=>f<end)
        ;[theta,pitch,r,y,x,z]=sample(shot[1],f)
        const close=Reflect.get(score,'portraitFrames')
        if(close && f>=close[0] && f<close[1]){
          const head=model.getObjectByName('head').getWorldPosition(V())
          x+=head.x;y+=head.y+.08;z+=head.z
        }
      }
      const shake=effects&&view==='cinema'?hits.reduce((a,h)=>a+(f<h?0:.05*Math.exp((h-f)*.34)),0):0
      camera.position.set(
        x + r * Math.cos(pitch) * Math.sin(theta),
        y + Math.sin(pitch) * r,
        z + r * Math.cos(pitch) * Math.cos(theta),
      )
      camera.lookAt(x + shake * Math.sin(f * 2.31), y + shake * Math.cos(f * 2.6), z)
      fx.seek(f,effects)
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
      hi = length,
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
      seek(f, $('#view').value, $('#fx').checked)
      scrub.value = frame
      $('#counter').textContent = 'F' + String(Math.floor(frame + 0.0001)+source).padStart(3, '0')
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
