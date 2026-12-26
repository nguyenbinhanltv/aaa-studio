// Harbour's own stage: the shared renderer on the Studio's canvas, its lights, the crane, and a loop that takes its step
// and its camera from the Studio. No practice capability: there is nobody to fight here.
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { lightRig } from '../../../packages/core/lights'
import type { CameraFrame, StudioServices } from '../../../packages/project-api'
import { renderer } from '../../../packages/renderer/render'
import { crane, craneMoves, LAYERS } from '../content/crane'
import { BOOK, EQUIPMENT, ITEMS, MASTER, vrms, WEAPONS } from './characters'
import { controls } from './controls'
import type { mixer } from './mixer'
import { ROOMS } from './rooms'

export async function start(services: StudioServices, sound: ReturnType<typeof mixer>) {
  const { boot, canvas } = services
  // Whoever has not the harbourmaster's file on a hosted Studio does not get the item.
  const gone = (await services.lacks(MASTER.url)) ? MASTER.id : ''
  boot.step('stage')
  const r = renderer({ canvas }), { scene, camera, device } = r
  const sky = new T.HemisphereLight(0xeaf2ff, 0x44505a, 1)
  sky.name = 'sky'
  const key = new T.DirectionalLight(0xfff4e2, 1.8)
  key.name = 'key'
  key.position.set(3, 5, 4)
  scene.add(sky, key, key.target)
  const pmrem = new T.PMREMGenerator(device), room = new RoomEnvironment(), probe = pmrem.fromScene(room, 0.04).texture
  room.dispose()
  scene.environment = probe
  scene.background = new T.Color(0x1b2024)
  const lights = lightRig(scene), machine = crane(scene)

  let frame: CameraFrame | null = null, each: (raw: number) => number = (raw) => raw, rate = 1, last = 0, loop = 0
  const eye = new T.Vector3(0, 1.6, 4), look = new T.Vector3(0, 1, 0), lens = { fov: camera.fov }
  // Frames of the last second, in the page's corner.
  const fps = document.getElementById('fps')
  let counted = 0, since = 0
  function tick(now: number) {
    loop = requestAnimationFrame(tick)
    counted++
    if (now - since >= 1000) {
      if (fps) fps.textContent = String(Math.round((counted * 1000) / (now - since)))
      ;[counted, since] = [0, now]
    }
    const wall = last ? Math.min(1 / 24, (now - last) / 1000) : 0
    last = now
    machine.tick(each(wall * rate))
    if (frame) {
      frame(wall, eye, look, lens)
      camera.position.copy(eye)
      camera.lookAt(look)
      if (camera.fov !== lens.fov) {
        camera.fov = lens.fov
        camera.updateProjectionMatrix()
      }
    }
    r.render(0, 0)
  }
  const stop = () => {
    cancelAnimationFrame(loop)
    loop = last = 0
  }
  boot.step('studio')
  canvas.dataset.ready = 'true'
  boot.handOver(() => void services.mount({
    scene, canvas, lights,
    view(f, e) {
      ;[frame, each] = [f, e]
      if (!loop) loop = requestAnimationFrame(tick)
    },
    rate: (to) => (rate = to ?? rate),
    suspend() {
      stop()
      sound.suspend()
    },
    resume() {
      loop ||= requestAnimationFrame(tick)
      sound.resume()
    },
    dispose() {
      stop()
      sound.dispose()
      probe.dispose()
      pmrem.dispose()
      device.dispose()
    },
    characters: {
      items: ITEMS.filter((i) => i.id !== gone), book: BOOK.filter((c) => c.id !== gone),
      equipment: { entries: EQUIPMENT, models: WEAPONS },
      vrms: vrms(sound.play).filter((c) => c.id !== gone),
    },
    effects: { moves: { crane: craneMoves(machine, sound.play) }, layers: LAYERS, rooms: ROOMS },
    audio: sound.capability,
    controls: controls(r.look, sound),
  }))
}
