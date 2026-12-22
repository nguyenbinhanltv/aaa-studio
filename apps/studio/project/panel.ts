import { resources } from './installed'
import { activeProject } from './storage'
import { readPart, writePart } from './extensions'
import { cueLevels } from './parts'
import {
  accept,
  capture,
  connect,
  lastSaved,
  request,
  showModel,
  studio,
  type Model,
} from './session'
import './panel.css'

const messages: Record<string, string> = {
  STALE_BASE: 'Dự án đã thay đổi ở cửa sổ khác. Sao chép phần cần giữ rồi tải lại trang trước khi lưu.',
  PROFILE_CONFLICT: 'Mã dự án đang thuộc hồ sơ khác. Kiểm tra kho trên máy.',
  INVALID_GLB: 'Tệp GLB hoặc VRM không hợp lệ.',
  EXTERNAL_URI: 'Model cần đóng gói toàn bộ dữ liệu trong một tệp.',
  DISK_FULL: 'Ổ đĩa không đủ chỗ.',
  BODY_LIMIT: 'Dữ liệu vượt giới hạn cho một lần lưu.',
  BACKUP_FAILED: 'Sao lưu không thành công. Dự án vẫn nguyên vẹn.',
  NO_BACKUP: 'Không tìm thấy bản sao lưu.',
  BAD_INPUT: 'Kiểm tra tệp và dữ liệu nhập.',
  EXTENSION_LIMIT: 'Dữ liệu của một công cụ vượt hạn mức lưu. Dự án vẫn giữ bản đã lưu trước.',
  BAD_EXTENSION: 'Dữ liệu của một công cụ không hợp lệ. Dự án vẫn giữ bản đã lưu trước.',
}
function message(error: unknown) {
  return (
    messages[(error as Error).message] ??
    'Chưa kết nối được kho trên máy. Kiểm tra dịch vụ local và thử lại.'
  )
}
const categories: Record<string, string> = {
  models: 'Model',
  audio: 'Âm thanh',
  environments: 'Môi trường',
  animations: 'Hoạt ảnh',
  vfx: 'VFX',
}
function button(label: string, fn: () => void) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = fn
  return b
}
function encode(file: File) {
  return new Promise<string>((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1])
    r.onerror = () => fail(r.error)
    r.readAsDataURL(file)
  })
}
export async function openProject(inStudio: boolean) {
  if (document.querySelector('.project-editor')) return
  const catalog = await resources()
  const el = document.createElement('dialog')
  el.className = 'project-editor'
  el.setAttribute('aria-labelledby', 'pe-name')
  el.innerHTML = `<div class="pe-bar"><div><small>DỰ ÁN TRÊN MÁY</small><h2 id="pe-name">Tài nguyên dự án</h2></div>
    <button data-done>Đóng bảng</button></div>
    <div role="status" data-status>Đang mở kho trên máy…</div>
    <div data-confirm hidden><button data-proceed>Xác nhận</button> <button data-stay>Hủy</button></div>
    <div class="pe-work" data-work hidden>
      <div class="pe-col">
        <h3>Tài nguyên <span data-count></span></h3>
        <button data-bin hidden></button>
        <input type="search" aria-label="Tìm tài nguyên" placeholder="Tìm model, clip, âm thanh…" data-filter>
        <div class="pe-list" data-list></div>
        <label>Nhập GLB hoặc VRM tự chứa (tối đa 22 MiB)<input type="file" accept=".glb,.vrm" data-file></label>
        <div data-upload></div>
      </div>
      <div class="pe-col">
        <label>Ghi chú dự án<textarea rows="4" maxlength="16000" placeholder="Ghi chú trên máy này…" data-note></textarea></label>
        <label>Âm thanh dự án<select data-slot></select></label>
        <label>Mức phát <output data-level></output><input type="range" min="0" max="200" data-gain></label>
        <p data-preset></p>
        <details><summary>Khôi phục dữ liệu</summary>
          <p>Đặt lại sẽ tạo bản sao lưu rồi đưa tài nguyên và thiết lập về trạng thái ban đầu.</p>
          <button data-reset>Đặt lại demo</button><div data-restore></div>
        </details>
      </div>
    </div>
    <div class="pe-bar pe-actions"><button data-home>Đóng dự án</button><button data-discard hidden>Bỏ thay đổi</button>
      <button data-cancel hidden>Hủy đóng</button><button data-save disabled>Lưu trên máy</button></div>`
  const get = <T extends HTMLElement = HTMLButtonElement>(name: string) =>
    el.querySelector<T>('[data-' + name + ']')!
  const status = get('status'),
    save = get('save'),
    done = get('done'),
    home = get('home')
  const note = get<HTMLTextAreaElement>('note'),
    slot = get<HTMLSelectElement>('slot'),
    gain = get<HTMLInputElement>('gain')
  const file = get<HTMLInputElement>('file'),
    filter = get<HTMLInputElement>('filter')
  document.body.append(el)
  el.showModal()
  home.hidden = !inStudio
  let dirty = false,
    busy = false,
    closing: 'panel' | 'project' | null = null
  let replace: string | undefined
  // One id per pending write, kept across retries until it succeeds or the edits change.
  let attempt: { key: string; id: string } | undefined
  const before = (e: BeforeUnloadEvent) => {
    if (dirty || busy) {
      e.preventDefault()
      e.returnValue = ''
    }
  }
  window.addEventListener('beforeunload', before)
  el.onclose = () => {
    window.removeEventListener('beforeunload', before)
    el.remove()
  }
  const leave = (mode: 'project' | 'panel') => {
    window.removeEventListener('beforeunload', before)
    el.close()
    el.remove()
    if (mode === 'project') location.replace('/')
  }
  function close(mode: 'project' | 'panel') {
    if (busy) return
    if (!dirty) return leave(mode)
    closing = mode
    status.textContent = 'Bạn có thay đổi chưa lưu.'
    get('discard').hidden = get('cancel').hidden = false
  }
  el.oncancel = (e) => {
    e.preventDefault()
    close('panel')
  }
  el.addEventListener('keydown', (e) => e.stopPropagation())
  done.onclick = () => close('panel')
  home.onclick = () => close('project')
  get('discard').onclick = () => leave(closing ?? 'panel')
  get('cancel').onclick = () => {
    closing = null
    get('discard').hidden = get('cancel').hidden = true
    status.textContent = 'Tiếp tục chỉnh sửa.'
  }
  let initial
  try {
    initial = await connect()
  } catch (e) {
    status.textContent = message(e)
    save.disabled = false
    save.textContent = 'Thử lại'
    save.onclick = () => {
      leave('panel')
      void openProject(inStudio)
    }
    return
  }
  if (!el.isConnected) return
  let state = structuredClone(initial.state)
  get('work').hidden = false
  const change = () => {
    dirty = true
    attempt = undefined
    status.textContent = 'Chưa lưu'
  }
  const levels = () => readPart(cueLevels, state.extensions[cueLevels.id])
  function showLevel() {
    gain.value = String(Math.round((levels()[slot.value] ?? 1) * 100))
    get('level').textContent = gain.value + '%'
  }
  for (const key of Object.keys(catalog.cues))
    slot.add(new Option(catalog.cues[key] ?? key, key))
  if (!slot.length) {
    slot.parentElement!.hidden = true
    gain.parentElement!.hidden = true
  }
  slot.onchange = showLevel
  gain.oninput = () => {
    const refused = writePart(state.extensions, cueLevels, { ...levels(), [slot.value]: Number(gain.value) / 100 })
    showLevel()
    if (refused) status.textContent = refused.message
    else change()
  }
  note.oninput = () => {
    state.note = note.value
    change()
  }
  let showRemoved = false
  get('bin').onclick = () => {
    showRemoved = !showRemoved
    rows()
  }
  function rows() {
    if (!state.removed.length) showRemoved = false
    get('bin').hidden = !state.removed.length
    get('bin').textContent = showRemoved ? 'Về catalog' : 'Đã gỡ (' + state.removed.length + ')'
    const list = get('list')
    list.replaceChildren()
    const term = filter.value.trim().toLowerCase()
    const draw = (id: string, name: string, category: string, model?: Model) => {
      const removed = state.removed.includes(id)
      if (removed !== showRemoved) return
      const label = model?.label ?? state.labels[id] ?? name
      if (!(label + ' ' + name + ' ' + category).toLowerCase().includes(term)) return
      const line = document.createElement('div')
      line.className = 'pe-item'
      const input = document.createElement('input')
      input.type = 'text'
      input.value = label
      input.maxLength = 120
      input.disabled = removed
      input.setAttribute('aria-label', 'Tên ' + name)
      input.title = name
      input.oninput = () => {
        if (model) model.label = input.value
        else state.labels[id] = input.value
        change()
      }
      const info = document.createElement('small')
      info.textContent = category
      const ops = document.createElement('div')
      ops.append(info)
      if (model) {
        ops.append(
          button('Xem 3D', async () => {
            if (dirty) {
              status.textContent = 'Lưu trước khi mở model.'
              return
            }
            try {
              if (studio()) {
                await showModel(model)
                leave('panel')
              } else
                location.assign(
                  '/?project=' + encodeURIComponent(activeProject()) + '&model=' + encodeURIComponent(id),
                )
            } catch (e) {
              status.textContent = message(e)
            }
          }),
          button('Thay tệp', () => {
            replace = id
            file.click()
          }),
        )
      }
      ops.append(
        button(model ? 'Xóa' : removed ? 'Đưa lại' : 'Gỡ khỏi catalog', () => {
          if (model) {
            if (replace === id) {
              file.value = ''
              replace = undefined
              get('upload').textContent = ''
            }
            state.models = state.models.filter((m) => m.id !== id)
          } else state.removed = removed ? state.removed.filter((i) => i !== id) : [...state.removed, id]
          rows()
          change()
        }),
      )
      line.append(input, ops)
      list.append(line)
    }
    for (const m of state.models) draw(m.id, m.label, 'Model local', m)
    for (const entry of catalog.assets)
      draw(entry.id, entry.source.split('/').pop()!, categories[entry.category])
    get('count').textContent = String(
      catalog.assets.filter((a) => !state.removed.includes(a.id)).length + state.models.length,
    )
    if (!list.childElementCount) list.textContent = 'Không có kết quả.'
  }
  filter.oninput = rows
  file.oncancel = () => {
    replace = undefined
  }
  file.onchange = () => {
    const f = file.files?.[0]
    if (!f) return
    if (f.size > 22 * 1024 ** 2 || !/\.(glb|vrm)$/i.test(f.name)) {
      file.value = ''
      replace = undefined
      status.textContent = 'Chọn GLB hoặc VRM tối đa 22 MiB.'
      return
    }
    get('upload').textContent = (replace ? 'Thay tệp bằng ' : 'Sẽ thêm ') + f.name
    change()
  }
  function refresh() {
    const doc = lastSaved()!
    state = structuredClone(doc.state)
    dirty = false
    note.value = state.note
    showLevel()
    rows()
    file.value = ''
    replace = undefined
    get('upload').textContent = ''
    status.textContent = doc.revision ? 'Đã lưu trên máy' : 'Sẵn sàng chỉnh sửa'
    get('preset').textContent = !catalog.assets.length
      ? 'Lưu kèm mô hình đang chọn, clip và thời điểm trên dòng thời gian.'
      : inStudio
      ? 'Lưu kèm trạng thái sân và các preset đã tạo trong Kỹ năng VFX.'
      : 'Gỡ khỏi catalog giữ tệp nguồn cho các chiêu đang dùng. Mở Studio để sửa preset VFX và tư thế.'
    get('reset').disabled = !doc.revision
    get('restore').replaceChildren(
      ...doc.backups.map((revision, i) =>
        button('Khôi phục bản lưu ' + (doc.backups.length - i), () => void write('restore', revision)),
      ),
    )
  }
  async function write(action: 'save' | 'reset' | 'restore', revision?: number, confirmed = false) {
    if (busy) return
    if (action !== 'save' && dirty) {
      status.textContent = 'Lưu hoặc bỏ thay đổi trước khi khôi phục.'
      return
    }
    if (action !== 'save' && !confirmed) {
      status.textContent =
        action === 'reset'
          ? 'Sao lưu rồi đặt lại dự án trên máy này?'
          : 'Thay trạng thái hiện tại bằng bản sao lưu?'
      get('confirm').hidden = false
      get('work').inert = save.disabled = true
      get('stay').onclick = () => {
        get('confirm').hidden = true
        get('work').inert = save.disabled = false
        status.textContent = 'Đã hủy.'
      }
      get('proceed').onclick = () => {
        get('confirm').hidden = true
        void write(action, revision, true)
      }
      get('stay').focus()
      return
    }
    busy = save.disabled = true
    get('work').inert = true
    status.textContent = 'Đang lưu…'
    try {
      const base = lastSaved()!.revision
      const key = action + ':' + (revision ?? '')
      if (attempt?.key !== key) attempt = { key, id: crypto.randomUUID() }
      const upload = file.files?.[0]
      // Each tool's part; one that is too large or invalid keeps its saved value and is named after the save.
      const refused = action === 'save' ? capture(state) : []
      const data =
        action === 'save'
          ? {
              state,
              upload: upload ? { label: upload.name, base64: await encode(upload), replace } : undefined,
            }
          : { revision }
      accept(await request({ action, base, request: attempt.id, ...data }))
      attempt = undefined
      refresh()
      if (refused.length) status.textContent += '. ' + refused.map((r) => r.message).join(' ')
      if (closing) leave(closing)
      else if (inStudio && action !== 'save') location.reload()
    } catch (e) {
      status.textContent = message(e)
    } finally {
      busy = save.disabled = false
      get('work').inert = false
    }
  }
  save.disabled = false
  save.onclick = () => void write('save')
  get('reset').onclick = () => void write('reset')
  refresh()
}
