const el = (id) => document.getElementById(id)
// The page is written in English. In Vietnamese each text, title and placeholder is looked up here; the choice is this
// page's own, because the store has an address of its own (docs/planning/languages.md).
const LANG = 'aaa_studio_lang_v1'
const VI = {
  'Disconnect': 'Ngắt kết nối',
  'SESSION': 'PHIÊN LÀM VIỆC',
  'Asset store': 'Kho tài nguyên',
  "Open the file owner.key at the path the terminal shows. The key is kept only in this page's memory.": 'Mở file owner.key theo đường dẫn hiện trong terminal. Khóa chỉ được giữ trong bộ nhớ của trang.',
  'project id': 'mã dự án',
  'Session key': 'Khóa phiên',
  'Connect': 'Kết nối',
  'Assets': 'Tài nguyên',
  'Find by id': 'Tìm theo mã',
  'Show more': 'Xem thêm',
  'Import a version': 'Nhập phiên bản',
  'Asset id': 'Mã tài nguyên',
  'Base version': 'Phiên bản gốc',
  'Source': 'Nguồn',
  'Right to use': 'Quyền sử dụng',
  'Private': 'Riêng tư',
  'Local tests only': 'Chỉ thử local',
  'May be distributed': 'Được phân phối',
  'Proof of the right': 'Bằng chứng quyền',
  'Choose files': 'Chọn file',
  'Add to the store': 'Nhập vào kho',
  'VERSION DETAILS': 'CHI TIẾT PHIÊN BẢN',
  'Choose an asset': 'Chọn tài nguyên',
  '← Previous version': '← Bản trước',
  'Current version': 'Bản hiện tại',
  'Have a worker check the files': 'Gửi worker kiểm file',
  'Status': 'Trạng thái',
  'Cancel the job': 'Hủy việc',
  'Remarks by frame': 'Nhận xét theo frame',
  'Save the remark': 'Lưu nhận xét',
  'Remark': 'Nhận xét',
  'Review': 'Kiểm duyệt',
  'Check and freeze the version': 'Kiểm tra và đóng băng phiên bản',
  'Ask for changes': 'Yêu cầu sửa',
  'Approve the content': 'Duyệt nội dung',
  'Approve the release': 'Duyệt phát hành',
  'Release number': 'Số bản phát hành',
  'Export a local package': 'Xuất gói local',
  'Project': 'Dự án',
  'The owner.key is needed': 'Cần khóa owner.key',
  'No asset matches.': 'Chưa có tài nguyên phù hợp.',
  'The file is too large': 'File quá lớn',
  'The decision is recorded.': 'Đã ghi quyết định.',
  'AAA Studio · Local store': 'AAA Studio · Kho local',
  'Confirm {decision} · {step} · {bundle}?': 'Xác nhận {decision} · {step} · {bundle}?',
  'Exported package v{version} · SHA-256 {hash}': 'Đã xuất gói v{version} · SHA-256 {hash}',
}
const vi = localStorage.getItem(LANG) === 'vi'
const t = (text, values = {}) => ((vi && VI[text]) || text).replace(/\{(\w+)\}/g, (all, name) => values[name] ?? all)
if (vi) {
  document.documentElement.lang = 'vi'
  document.title = t(document.title)
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const node = walk.currentNode
    const text = node.data.trim().replace(/\s+/g, ' ')
    const [, before, words] = /^((?:\d+\s+\/\s+)?)(.*)$/.exec(text)
    if (VI[words]) node.data = before + t(words)
  }
  for (const node of document.querySelectorAll('[aria-label], [placeholder]'))
    for (const name of ['aria-label', 'placeholder']) if (node.hasAttribute(name)) node.setAttribute(name, t(node.getAttribute(name)))
}

let project, key, cursor, selected, head, review, job
const show = (msg, error = false) => {
  el('message').textContent = msg
  el('message').className = error ? 'error' : ''
}
const json = (value) => JSON.stringify(value, null, 2)
async function api(path, data, headers = {}) {
  const r = await fetch('/studio-api/v1/projects/' + project + '/' + path, {
    method: data ? 'POST' : 'GET',
    headers: {
      authorization: 'Bearer ' + key,
      'content-type': 'application/json',
      'idempotency-key': crypto.randomUUID(),
      ...headers,
    },
    body: JSON.stringify(data),
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.code + ' · ' + result.requestId)
  return result
}
let busy = false
function bind(node, fn, event = 'click') {
  node.addEventListener(event, async (e) => {
    e.preventDefault()
    if (busy) return
    busy = true
    show('')
    try {
      await fn(event === 'submit' ? Object.fromEntries(new FormData(node)) : null)
    } catch (error) {
      show(error.message, true)
    } finally {
      busy = false
    }
  })
}
const click = (id, fn) => bind(el(id), fn)
const form = (id, fn) => bind(el(id), fn, 'submit')
el('lang').textContent = vi ? 'English' : 'Tiếng Việt'
click('lang', () => {
  localStorage.setItem(LANG, vi ? 'en' : 'vi')
  location.reload()
})
form('connect', async (data) => {
  project = data.project
  key = data.key.trim()
  const cap = await api('capabilities')
  if (cap.access !== 'owner') throw Error(t('The owner.key is needed'))
  el('connect').reset()
  el('login').hidden = true
  el('desk').hidden = el('logout').hidden = false
  el('project').textContent = project
  await browse()
})
click('logout', () => location.reload())
async function browse(more = false) {
  const r = await api(
    'assets?' + new URLSearchParams({ q: el('search').value, cursor: more ? cursor : '' }),
  )
  cursor = r.next
  if (!more) el('items').replaceChildren()
  if (!more && !r.items.length) el('items').textContent = t('No asset matches.')
  for (const item of r.items) {
    const button = document.createElement('button')
    button.textContent = item.asset + '  ·  v' + item.head
    bind(button, () => select(item.asset, item.head, item.head))
    el('items').append(button)
  }
  el('next').hidden = !cursor
}
bind(el('search'), () => browse(), 'change')
click('next', () => browse(true))
async function select(asset, rev, latest) {
  const info = await api('assets/' + asset + '/versions/' + rev)
  selected = { asset, rev }
  head = latest
  review = job = null
  el('approval').hidden = el('check').hidden = el('cancel').hidden = true
  el('selection').hidden = false
  el('title').textContent = asset + '  /  v' + rev
  el('info').textContent = json(info)
  el('prev').hidden = rev <= 1
  el('latest').hidden = rev === head
  el('prepare').disabled = rev !== head
  el('upload').elements.asset.value = asset
  el('upload').elements.base.value = head
  await remarks()
}
click('prev', () => select(selected.asset, selected.rev - 1, head))
click('latest', () => select(selected.asset, head, head))
form('upload', async ({ asset, source, scope, proof, base }) => {
  const files = []
  for (const file of el('upload').elements.files.files) {
    if (file.size > 24 * 1024 * 1024) throw Error(t('The file is too large'))
    const data = await new Promise((ok, fail) => {
      const fr = new FileReader()
      fr.onload = () => ok(fr.result)
      fr.onerror = fail
      fr.readAsDataURL(file)
    })
    files.push({ name: file.name, base64: data.split(',')[1] })
  }
  const v = await api(
    'assets/' + asset + '/versions',
    { base: Number(base), source, scope, proof, files },
    { 'if-match': '"' + base + '"' },
  )
  await browse()
  await select(asset, v.rev, Math.max(Number(base), v.rev))
})
async function remarks() {
  const list = await api('revision-remarks?' + new URLSearchParams(selected))
  el('remarks').replaceChildren(
    ...list.map((n) => {
      const row = document.createElement('p')
      row.textContent = n.frame + ' · ' + n.body
      return row
    }),
  )
}
form('addRemark', async ({ frame, body }) => {
  await api('revision-remarks', { ...selected, frame: Number(frame), body })
  el('addRemark').reset()
  await remarks()
})
click('verify', async () => {
  job = await api('jobs', selected)
  el('check').hidden = el('cancel').hidden = false
  show(job.id + ' · ' + job.status)
})
click('check', async () => show((await api('jobs/' + job.id)).status))
click('cancel', async () => show((await api('jobs/' + job.id + '/cancel', {})).status))
async function refresh() {
  el('evidence').textContent = json(await api('reviews/' + review.bundle))
}
click('prepare', async () => {
  review = await api('bundles/prepare', selected)
  await refresh()
  el('approval').hidden = false
})
async function decide(step, decision) {
  if (!confirm(t('Confirm {decision} · {step} · {bundle}?', { decision, step, bundle: review.bundle.slice(0, 12) }))) return
  await api('reviews/' + review.bundle + '/decisions', { step, decision, preview: review.preview })
  await refresh()
  show(t('The decision is recorded.'))
}
click('reject', () => decide('content', 'changes_requested'))
click('approve', () => decide('content', 'approved'))
click('release', () => decide('publish', 'approved'))
form('publish', async ({ version }) => {
  const r = await api('releases', { bundle: review.bundle, version: Number(version) })
  show(t('Exported package v{version} · SHA-256 {hash}', { version, hash: r.hash }))
})
