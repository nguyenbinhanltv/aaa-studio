// The pictures of the library's models as this page knows them (docs/planning/model-library.md, M1), by the SHA-256 of
// the model's file. The project's store keeps them (apps/api/pictures.ts); one that is missing is drawn in the Studio,
// where the 3D code is, and shown by every other page from then on.
import { modelPictures, savePicture } from './session'

export interface Pictured {
  hash: string
  /** The file, read only when its picture has to be drawn. */
  bytes(): Promise<ArrayBuffer>
}
const known = new Map<string, string>()
/** Asked for already, or a file that gave no picture: not again on this page. */
const asked = new Set<string>(),
  refused = new Set<string>()

export const pictureOf = (hash: string | undefined) => (hash ? known.get(hash) : undefined)

/** Read what the store has of these; the cards keep their icons when it cannot be asked (an older local API). */
export async function readPictures(hashes: string[]) {
  const wanted = [...new Set(hashes)].filter((h) => !known.has(h) && !asked.has(h)).slice(0, 200)
  if (!wanted.length) return
  for (const h of wanted) asked.add(h)
  try {
    for (const [hash, url] of Object.entries(await modelPictures(wanted))) known.set(hash, url)
  } catch (e) {
    console.warn('model pictures', e)
  }
}

const dataURL = (blob: Blob) =>
  new Promise<string>((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => fail(r.error)
    r.readAsDataURL(blob)
  })
let turn: Promise<unknown> = Promise.resolve()
/** Draw the missing ones, one at a time, while `on()` holds; `drawn` hears of each. A file that cannot be drawn keeps
 *  its icon. */
export function drawPictures(models: Pictured[], on: () => boolean, drawn: (hash: string) => void) {
  return (turn = turn.then(async () => {
    for (const { hash, bytes } of models) {
      if (!on()) return
      if (known.has(hash) || refused.has(hash)) continue
      try {
        const [{ portrait }, file] = await Promise.all([import('./portrait'), bytes()])
        const url = await dataURL(await portrait(file))
        known.set(hash, url)
        drawn(hash)
        await savePicture(hash, url.split(',')[1])
      } catch (e) {
        refused.add(hash)
        console.warn('model picture', e)
      }
    }
  }))
}
