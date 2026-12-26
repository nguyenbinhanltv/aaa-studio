// Local, owner-only routes. The staging area, decisions and reference pictures never use the public file endpoint.
import { WORKSHOP } from '../routes/workshop.ts'
import { characterIn, shelfOf } from './store/folders.mjs'
import { readProject } from './store/project-folder.mjs'
import { requestStore, publicRequest } from './requests/store.mjs'
import { readBody, readJSON, sendJSON, sendError, reviewedVersion } from './server-api.mjs'
import { wizardView, changeWizard, loadPicture, savePicture, readWizard } from './wizard/store.mjs'
import { requireWizard } from './wizard/model.mjs'

export function createWizardHandler({ root }) {
  const shelf = shelfOf(root), requests = requestStore(shelf)
  return async (req, res, pathname) => {
    const m = /^\/api\/characters\/([^/]+)\/wizard(?:\/(pictures)(?:\/([^/]+))?)?$/.exec(pathname)
    if (!m) return false
    const [, id, pictures, key] = m
    try {
      requireWizard(shelf.dir, 'hosted')
      const c = characterIn(shelf, id)
      const current = async () => {
        const r = await requests.current()
        return r?.characterId === id ? publicRequest(r) : null
      }
      if (pictures) {
        await readProject(c)
        requireWizard((await readWizard(c))?.active, 'bad_stage')
        if (key) {
          requireWizard(['GET', 'HEAD'].includes(req.method), 'method_not_allowed')
          const { bytes, mime } = await loadPicture(c, key)
          res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'private, no-store', 'Content-Length': bytes.length, 'X-Content-Type-Options': 'nosniff' })
          res.end(req.method === 'HEAD' ? undefined : bytes)
        } else {
          requireWizard(req.method === 'PUT', 'method_not_allowed')
          const picture = await savePicture(c, await readBody(req, 20 * 1024 ** 2))
          sendJSON(res, 200, { picture })
        }
      } else if (req.method === 'GET') {
        const view = await wizardView(c, await current())
        const result = view.nodes?.result
        if (view.finished && result?.status === 'approved') {
          view.reviewedVersion = await reviewedVersion(id, result.comparison.output)
          if (view.reviewedVersion) result.status = 'done'
        }
        sendJSON(res, 200, view)
      } else {
        requireWizard(req.method === 'POST', 'method_not_allowed')
        const body = WORKSHOP['wizard.change'].body.safeParse(await readJSON(req))
        requireWizard(body.success, 'bad_request')
        await shelf.alone(() => c.held(async () => changeWizard(c, body.data, await current())))
        sendJSON(res, 200, { ok: true })
      }
    } catch (e) { await sendError(res, e, root) }
    return true
  }
}
