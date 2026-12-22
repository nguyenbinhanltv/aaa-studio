// The editor for data-only projects. It shares the workshop, stage, inspector measurements,
// timeline, controls and revision store with packaged projects. No game host is needed.
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { VRMUtils, type VRM } from '@pixiv/three-vrm'
import { vrmLoader } from './characters/vrm'
import { readModel } from './characters/model'
import { clipMixer, type ClipMixer } from './characters/mixer'
import { stageKit } from './stagekit'
import { timeline } from './timeline'
import { activeProject } from './project/storage'
import { markOpened } from './project/opened'
import { localProjects } from './project/installed'
import { connect, followWindows, lastSaved, leftPlace, modelBytes, openTools, trackPlace, type Model } from './project/session'
import { projectErrorWords } from './project/errors'
import { openProject } from './project/panel'
import { commands } from './ui/commands'
import { keymap } from './ui/keymap'
import { button } from './ui/button'
import { signal } from './ui/store'
import { toast } from './toast'
import { themeButton, themeCommands } from './ui/theme-switch'
import { avatarStage } from './avatar/stage'
import { avatarRoutes, errorWords, fileBytes, httpAvatarApi } from './avatar/api'
import { avatarWorkshop } from './avatar/workspace'
import './styles/tokens.css'
import './styles/base.css'
import './ui/ui.css'
import './styles/tailwind.css'
import './studio.css'
import './styles/editor.css'

const el = (selector: string) => document.querySelector<HTMLElement>(selector)!
const status = (text: string) => {
  el('footer').textContent = text
}

async function start() {
  const project = (await localProjects()).find((p) => p.id === activeProject())
  if (!project) throw Error('Không tìm thấy dự án trên máy.')
  const saved = await connect()
  markOpened(project.id)
  el('#project-title').textContent = project.name
  document.title = project.name + ' · AAA Studio'
  const viewport = el('#viewport')
  const canvas = el('#view') as HTMLCanvasElement
  const renderer = new T.WebGLRenderer({ canvas, antialias: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(40, 1, 0.01, 200)
  const controls = new OrbitControls(camera, canvas)
  const key = new T.DirectionalLight(0xffffff, 2)
  key.position.set(2, 4, 3)
  scene.add(key, new T.HemisphereLight(0xffffff, 0xaaaabb, 1.7))
  const stage = stageKit(scene)
  stage.enter()
  const size = new ResizeObserver(() => {
    const w = viewport.clientWidth,
      h = viewport.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  })
  size.observe(viewport)
  const shown = signal(false)
  const spot = avatarStage(scene)
  const api = httpAvatarApi(project.id)
  const workshop = avatarWorkshop({
    api,
    browser: el('#workshop'),
    viewport,
    shown,
    stage: spot,
    panes: { step: el('#step'), info: el('#info'), progress: el('#progress') },
    title(name) {
      if (shown()) status(name)
    },
    toast: status,
    async picture() {
      renderer.render(scene, camera)
      return canvas
    },
  })
  const loader = vrmLoader().setMeshoptDecoder(MeshoptDecoder)
  let selected = '',
    serial = 0,
    rate = 1
  // U2.6: the model's clips on the mixer the packaged Studio's local models share (apps/studio/characters/mixer.ts).
  let mixer: ClipMixer | undefined,
    vrm: VRM | undefined
  let subject: T.Group | undefined
  let height = 1.8,
    selectedRev = 0,
    still = true
  const clips = () => mixer?.clips ?? []
  function focus() {
    const at = shown() ? spot.at : new T.Vector3()
    stage.place(at)
    let h = shown() ? 1.8 : height
    controls.target.copy(at).y += h / 2
    if (!shown() && subject) {
      const bounds = new T.Box3().setFromObject(subject)
      if (!bounds.isEmpty()) {
        // Keep the full root translation in frame while scrubbing a jump or moving prop.
        // Offsets are local to the moving node. Cubic spline keys also contain two tangents.
        const rootMotion = mixer?.motion
        if (rootMotion) {
          const { node, keys } = rootMotion
          const stride = keys.getValueSize()
          const travel = new T.Box3().expandByPoint(new T.Vector3())
          const delta = new T.Vector3()
          const basis = new T.Matrix3()
          if (node.parent) basis.setFromMatrix4(node.parent.matrixWorld)
          if (stride === 3 || stride === 9) {
            for (let i = stride === 9 ? 3 : 0; i < keys.values.length; i += stride) {
              delta.fromArray(keys.values, i).sub(node.position)
              if (still) delta.x = delta.z = 0
              travel.expandByPoint(delta.applyMatrix3(basis))
            }
            bounds.min.add(travel.min)
            bounds.max.add(travel.max)
          }
        }
        bounds.getCenter(controls.target)
        const size = bounds.getSize(new T.Vector3())
        h = Math.max(0.1, size.y, size.z, size.x / camera.aspect)
      }
    }
    const distance = h * 2
    camera.far = Math.max(200, distance * 6)
    camera.near = Math.min(0.01, distance / 500)
    camera.updateProjectionMatrix()
    camera.position.copy(controls.target).add(new T.Vector3(0, h * 0.08, distance))
    controls.update()
  }
  focus()
  const tl = timeline(
    {
      clips: () => clips().map((c) => ({ name: c.name, dur: c.duration })),
      play(name) {
        if (mixer?.play(name)) focus()
      },
      now: () => mixer?.now() ?? { name: '' },
      hidden: () => undefined,
      seek(t) {
        mixer?.seek(t)
      },
      rate(value) {
        if (value !== undefined) rate = value
        return rate
      },
      inPlace(on) {
        still = on
        mixer?.inPlace(on)
        if (mixer?.motion) focus()
      },
    },
    el('.st-clips'),
    el('.st-timeline'),
  )
  function clear() {
    mixer?.dispose()
    if (subject) {
      subject.removeFromParent()
      VRMUtils.deepDispose(subject)
    }
    selected = ''
    selectedRev = 0
    subject = vrm = mixer = undefined
    tl.reset()
    el('#selection').textContent = 'Chưa chọn đối tượng'
    el('dl').replaceChildren()
    el('#empty').hidden = shown()
  }
  const versions = new Map<string, { name: string; url: string }>()
  function models() {
    return lastSaved()?.state.models ?? []
  }
  async function load(id: string, label: string, bytes: Promise<ArrayBuffer>) {
    const ticket = ++serial
    const gltf = await loader.parseAsync(await bytes, '')
    if (ticket !== serial) {
      VRMUtils.deepDispose(gltf.scene)
      return
    }
    clear()
    selected = id
    selectedRev = models().find((m) => m.id === id)?.rev ?? 0
    subject = gltf.scene
    vrm = gltf.userData.vrm
    if (vrm) VRMUtils.rotateVRM0(vrm)
    const box = new T.Box3().setFromObject(subject)
    const center = box.getCenter(new T.Vector3())
    const extent = box.getSize(new T.Vector3())
    height = Math.max(0.1, extent.x, extent.y, extent.z)
    if (!box.isEmpty()) subject.position.sub(new T.Vector3(center.x, box.min.y, center.z))
    scene.add(subject)
    subject.visible = !shown()
    const stats = readModel([subject])
    el('#selection').textContent = label
    el('#empty').hidden = true
    mixer = clipMixer(subject, gltf.animations)
    mixer.inPlace(still)
    for (const [title, value] of Object.entries({
      Lưới: stats.meshes,
      'Tam giác': stats.triangles,
      Xương: stats.bones,
      'Vật liệu': stats.materials.length,
      Clip: clips().length,
    })) {
      const dt = document.createElement('dt'),
        dd = document.createElement('dd')
      dt.textContent = title
      dd.textContent = value.toLocaleString('vi')
      el('dl').append(dt, dd)
    }
    tl.reset()
    if (clips().length) tl.pick(clips()[0].name)
    else focus()
    list()
    status(label)
  }
  async function choose(id: string) {
    const model = models().find((m) => m.id === id)
    const version = versions.get(id)
    if (model)
      await load(
        id,
        model.label,
        modelBytes(id).then((b) => b.buffer as ArrayBuffer),
      )
    else if (version)
      await load(
        id,
        version.name,
        fileBytes(version.url),
      )
    else return false
    return true
  }
  function list() {
    const rows = [...models().map((m) => [m.id, m.label]), ...[...versions].map(([id, v]) => [id, v.name])]
    el('#entries').replaceChildren(
      ...rows.map(([id, name]) => {
        const row = button({ cmd: 'item.choose', args: id, variant: 'ghost' }, name)
        row.setAttribute('aria-current', String(id === selected))
        return row
      }),
    )
  }
  // The finished characters, through the workshop's one client (U4.9): a refusal shows in words, the list stays.
  async function refresh() {
    try {
      const rows = await avatarRoutes(project!.id).call<
        {
          id: string
          name: string
          status: string
          current: number
          versions: { version: number; url: string }[]
        }[]
      >('GET', '/versions')
      versions.clear()
      for (const row of rows) {
        const v = row.versions.find((v) => v.version === row.current)
        if (v && row.status !== 'trashed') versions.set('avatar:' + row.id, { name: row.name, url: v.url })
      }
    } catch (e) {
      status('Không đọc được danh sách nhân vật: ' + errorWords(e))
    }
    list()
  }
  async function showWorkshop(on: boolean) {
    shown.set(on)
    toggle.textContent = on ? 'Về sân chung' : 'Xưởng nhân vật'
    if (subject) subject.visible = !on
    el('#empty').hidden = on || !!subject
    for (const name of ['#models', '#stats', '.st-timeline']) el(name).hidden = on
    for (const name of ['#workshop', '#steps', '#progress']) el(name).hidden = !on
    focus()
    if (!on) {
      await refresh()
      if (selected.startsWith('avatar:') && !(await choose(selected))) clear()
    }
  }
  commands.add(
    { id: 'project.edit', group: 'Dự án', title: 'Tài nguyên', run: () => openProject(true) },
    {
      id: 'item.choose',
      group: 'Dự án',
      title: 'Chọn mô hình',
      run: (id) => choose(String(id)).catch(() => status('Không đọc được mô hình.')),
    },
    { id: 'editor.workshop', group: 'Dự án', title: 'Xưởng nhân vật', run: () => showWorkshop(!shown()) },
    {
      id: 'stage.mode',
      group: 'Sân',
      title: 'Đổi nền',
      run: () => stage.setMode(stage.mode === 'light' ? 'dark' : 'light'),
    },
    { id: 'stage.frame', group: 'Sân', title: 'Đặt lại góc nhìn', run: focus },
  )
  themeCommands()
  const toggle = button({ cmd: 'editor.workshop', variant: 'outline' }, 'Xưởng nhân vật')
  el('nav').append(
    toggle,
    button({ cmd: 'stage.mode', variant: 'ghost' }, 'Đổi nền'),
    button({ cmd: 'stage.frame', variant: 'ghost' }, 'Đặt lại góc nhìn'),
    themeButton(true),
    button({ cmd: 'project.edit', variant: 'default' }, 'Tài nguyên'),
  )
  keymap({
    lists: '.st-clips, .av-list',
    dialog: () => !!document.querySelector('dialog[open]'),
    shell: el('#studio'),
  })
  function snapshot() {
    return { item: selected, clip: tl.clip, t: mixer?.now().t ?? 0, mode: stage.mode }
  }
  async function restore(state: ReturnType<typeof snapshot>) {
    if (state.mode === 'dark' || state.mode === 'light') stage.setMode(state.mode)
    if (state.item && (await choose(state.item)) && state.clip && tl.pick(state.clip)) {
      tl.seek(state.t)
      focus()
    }
  }
  // U4.5, as the packaged Studio (apps/studio/studio.ts followProject): another view is unsaved work from now on, what
  // another window saves is told at once, and the view an earlier page left unsaved can be had back.
  const stops: (() => void)[] = []
  function followProject() {
    openTools()
    stops.push(
      trackPlace({
        // The clip plays by itself: only one held at a moment says where.
        read: () => ({ ...snapshot(), v: 1, run: !tl.stopped }),
        name(view) {
          const { item, clip } = view as { item?: string; clip?: string }
          return [models().find((m) => m.id === item)?.label ?? versions.get(item ?? '')?.name ?? 'sân trống', clip].filter(Boolean).join(' · ')
        },
      }),
      followWindows((news) => {
        if ('error' in news) return status('Dự án vừa được lưu ở cửa sổ khác nhưng chưa đọc được bản mới. ' + projectErrorWords(news.error))
        status('Dự án vừa được lưu ở cửa sổ khác: ' + news.changed.join(', ') + '. ' + (news.clash.length ? 'Trùng với phần bạn chưa lưu; lúc lưu Studio sẽ hỏi giữ bản nào.' : 'Cửa sổ này đã nạp bản mới.'))
      }),
    )
    const left = leftPlace()
    if (left) toast(`Lần trước bạn rời dự án khi chưa lưu, ở ${left.name}.`, { action: { label: 'Về chỗ đó', run: () => void restore(left.view as ReturnType<typeof snapshot>) } })
  }
  const q = new URLSearchParams(location.search)
  let revision = saved.revision
  const ready = (async () => {
    list()
    await refresh().catch(() => status('Chưa kết nối được Xưởng nhân vật.'))
    if (q.has('model')) await choose(q.get('model')!)
    else if (saved.state.view) await restore(JSON.parse(saved.state.view))
    followProject()
    if (q.has('manage')) await openProject(true)
    status('Sẵn sàng')
    return { item: selected }
  })()
  Object.assign(window, {
    __studio: {
      ready,
      project: project.id,
      choose,
      commands,
      snapshot,
      restore,
      avatar: workshop,
      characters: {
        open: (file: File) => load('', file.name, file.arrayBuffer()),
        show: (m: Model) => choose(m.id),
        model: () => (subject ? readModel([subject]) : null),
      },
      timeline: tl,
    },
  })
  let previous = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
    previous = now
    if (shown()) spot.tick()
    else {
      mixer?.loop(tl.loop)
      mixer?.update(dt * rate)
      vrm?.update(dt * rate)
      tl.frame()
    }
    if (lastSaved()?.revision !== revision) {
      revision = lastSaved()!.revision
      if (selected && !versions.has(selected)) {
        const model = models().find((m) => m.id === selected)
        if (!model) clear()
        else if (model.rev !== selectedRev)
          void choose(selected).catch(() => status('Không đọc được phiên bản mới.'))
        else el('#selection').textContent = model.label
      }
      list()
    }
    renderer.render(scene, camera)
  })
  canvas.dataset.ready = 'true'
  window.addEventListener(
    'pagehide',
    (event) => {
      if (event.persisted) return
      for (const stop of stops.splice(0)) stop()
      serial++
      renderer.setAnimationLoop(null)
      size.disconnect()
      clear()
      controls.dispose()
      stage.leave()
      VRMUtils.deepDispose(scene)
      renderer.dispose()
    },
    { once: true },
  )
  await ready
}
void start().catch((e) => status(e.message))
