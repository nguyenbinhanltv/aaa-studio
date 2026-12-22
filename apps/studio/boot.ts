import './style.css'
import { bootScreen } from './boot-screen'
import { activeProject } from './project/storage'
import { integration } from './project/installed'
import { pinnedModel } from './project/session'
import { commands } from './ui/commands'
import { button } from './ui/button'

const boot = bootScreen()
async function open() {
  const project = await integration(activeProject())
  if (!project) throw Error('Không tìm thấy dự án.')
  await project.start({
    boot,
    commands,
    button,
    pinnedModel,
    async mount(host) {
      ;(await import('./studio')).mount(host)
    },
  })
}
open().catch((e) => {
  console.error(e)
  boot.fail(e)
})
