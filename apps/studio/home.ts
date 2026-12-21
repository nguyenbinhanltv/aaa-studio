import './styles/home.css'
import project from '../../projects/studio-demo/project.json'

const enabled = import.meta.env.VITE_EDITOR_ONLY !== '1'
const message = document.querySelector<HTMLElement>('#home-hint')!
const row = document.querySelector<HTMLElement>('.project-row')!
const launch = document.querySelector<HTMLAnchorElement>('#open-project')!
const params = new URLSearchParams(location.search)
if (!enabled) message.textContent = 'Máy này chưa có dự án.'
else {
  row.hidden = false
  const target = new URL(project.entry, location.origin)
  if (params.has('project') && params.get('project') !== project.id) {
    message.textContent = 'Không tìm thấy dự án trên máy. Chọn một dự án có sẵn.'
  } else if (params.size) {
    message.textContent = 'Mở Studio Demo để tiếp tục từ liên kết này.'
    target.search = params.toString()
  }
  target.searchParams.set('project', project.id)
  launch.href = target.href
  document.getElementById('manage-project')!.onclick = async () => {
    const manager = await import('./project/panel')
    await manager.openProject(false)
  }
}
