const el = (id) => document.getElementById(id)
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
form('connect', async (data) => {
  project = data.project
  key = data.key.trim()
  const cap = await api('capabilities')
  if (cap.access !== 'owner') throw Error('Cần khóa owner.key')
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
  if (!more && !r.items.length) el('items').textContent = 'Chưa có tài nguyên phù hợp.'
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
  await notes()
}
click('prev', () => select(selected.asset, selected.rev - 1, head))
click('latest', () => select(selected.asset, head, head))
form('upload', async ({ asset, source, scope, proof, base }) => {
  const files = []
  for (const file of el('upload').elements.files.files) {
    if (file.size > 24 * 1024 * 1024) throw Error('File quá lớn')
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
async function notes() {
  const list = await api('notes?' + new URLSearchParams(selected))
  el('notes').replaceChildren(
    ...list.map((n) => {
      const row = document.createElement('p')
      row.textContent = n.frame + ' · ' + n.body
      return row
    }),
  )
}
form('addNote', async ({ frame, body }) => {
  await api('notes', { ...selected, frame: Number(frame), body })
  el('addNote').reset()
  await notes()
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
  if (!confirm('Xác nhận ' + decision + ' · ' + step + ' · ' + review.bundle.slice(0, 12) + '?')) return
  await api('reviews/' + review.bundle + '/decisions', { step, decision, preview: review.preview })
  await refresh()
  show('Đã ghi quyết định.')
}
click('reject', () => decide('content', 'changes_requested'))
click('approve', () => decide('content', 'approved'))
click('release', () => decide('publish', 'approved'))
form('publish', async ({ version }) => {
  const r = await api('releases', { bundle: review.bundle, version: Number(version) })
  show('Đã xuất gói v' + version + ' · SHA-256 ' + r.hash)
})
