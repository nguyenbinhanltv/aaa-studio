// The entry of every installed project's page (its own index.html or the one the Studio supplies): the Studio builds
// its frame, finds the project, and runs the session's lifecycle (apps/studio/project/lifecycle.ts):
//   register  the registry's metadata (STUDIO_PACKAGES) and the integration's module
//   activate  start(services): the project builds its picture and may mount a stage of its own
//   mount     the shell (apps/studio/studio.ts) on that stage, or on the Studio's neutral stage when the project gave
//             none; a project that called services.standalone() keeps its page (the ?qa test page)
//   suspend / resume on the back-forward cache, dispose when the page goes
// No page needs any of the Studio's DOM: the canvas, the loading frame and the shell are made here.
import { t } from './lang'
import './style.css'
import { bootScreen } from './boot-screen'
import { activeProject } from './project/storage'
import { integration } from './project/installed'
import { pinnedModel } from './project/session'
import { projectSession, type ProjectSession } from './project/lifecycle'
import { commands } from './ui/commands'
import { button } from './ui/button'
import type { Project, ProjectStage } from '../../packages/project-api'

const installed: Project[] = import.meta.env.STUDIO_PACKAGES
const id = activeProject()
const meta = installed.find((p) => p.id === id)
/** The viewport's canvas: the page's own if it brought one (older package pages), else the Studio's. */
function viewCanvas() {
  const have = document.querySelector<HTMLCanvasElement>('canvas#field')
  if (have) return have
  const canvas = document.createElement('canvas')
  canvas.id = 'field'
  document.body.prepend(canvas)
  return canvas
}
const canvas = viewCanvas()
const boot = bootScreen(meta?.name)

async function shell(session: ProjectSession) {
  ;(await import('./studio')).mount(session)
}

async function open() {
  if (!id) throw Error(t('This page names no project. Open the project list and choose one.'))
  const load = meta && integration(id)
  if (!load) throw Error(t('There is no project "{id}" in this build of the Studio.', { id }))
  const project = await load
  const session = projectSession(meta)
  addEventListener('pagehide', (e) => (e.persisted ? session.suspend() : session.dispose()))
  addEventListener('pageshow', (e) => e.persisted && session.resume())
  let mounted = false,
    standalone = false
  session.activate()
  await project.start({
    project: meta,
    canvas,
    // The project's part of the loading screen: its steps; the frame itself goes when the shell is in the page.
    boot: { step: boot.step, handOver: boot.handOver, done() {} },
    commands,
    button,
    pinnedModel,
    async mount(stage: ProjectStage) {
      if (mounted) throw Error('mount() called twice')
      mounted = true
      session.mount(stage)
      await shell(session)
    },
    standalone() {
      standalone = true
      boot.done()
    },
  })
  if (mounted || standalone) return
  // Nothing of its own to show: the Studio's neutral stage, with no capability.
  boot.step('studio')
  const { neutralStage } = await import('./project/neutral')
  session.mount(neutralStage())
  boot.handOver(() => void shell(session).catch(boot.fail))
}
open().catch((e) => {
  console.error(e)
  boot.fail(e)
})
