// What the Studio cannot read in a model, in the words of the page (HU19): under the files waiting in Assets, beside a saved
// one, and on the stage in place of what a library says. Each begins small, to stand after the name of the file.
import { factsOf, modelFacts, type ModelFact } from '../../../packages/core/model-facts'
import { SaidError, t } from '../lang'

/** Names one after another, the last with "and". */
const and = (of: string[]) => (of.length > 1 ? t('{names} and {last}', { names: of.slice(0, -1).join(', '), last: of.at(-1)! }) : (of[0] ?? ''))
const named = (f: Extract<ModelFact, { is: 'unknown' }>) =>
  f.extensions.length ? and([...f.extensions, ...(f.more ? [t('{n} more', 'extensions', { n: f.more })] : [])]) : t('an extension without a proper name')
export function unreadWords(f: ModelFact): string {
  if (f.is === 'packed') return t('it is packed with {with}, which the Studio does not read, so it cannot be shown. Export it without that.', { with: and(f.with) })
  if (f.is === 'vrm') return t('it calls itself a VRM, but the part that makes it one is damaged, not complete or of another version, so it cannot be shown. Export it again as a VRM.')
  if (f.is === 'bones') return t('it is a VRM without bones that every VRM needs, so it cannot be shown: {bones}. Set them where it was made and export it again.', { bones: f.bones.join(', ') })
  if (f.is === 'unknown') return t('it may look wrong: it needs {extensions}, which the Studio does not know.', { extensions: named(f) })
  return t('it may bend differently: it has room for more than four bones a point, and the Studio uses the first four.')
}
/** Of a file on this computer: its first twenty bytes and its description are read, and no more. */
export const factsOfFile = (file: Blob) => factsOf((start, length) => file.slice(start, start + length).arrayBuffer())

/** Why a model did not open: the first thing its description names that keeps it from it, else what the loader met. The loader's own
 *  sentence goes to the console. `bytes`: the file, where it came. */
export async function whyNotOpened(e: unknown, bytes?: ArrayBuffer): Promise<string> {
  console.warn('model file:', e)
  const facts = await factsIn(bytes),
    stops = facts.find((f) => f.is !== 'unknown' && f.is !== 'weights')
  if (stops) return unreadWords(stops)
  const said = String((e as Error)?.message)
  // A description that says nothing of it, or is too large to be read for this.
  const packed = /(DRACO|KTX2)Loader/.exec(said)?.[1]
  if (packed) return unreadWords({ is: 'packed', with: [packed === 'KTX2' ? 'KTX2' : 'Draco'] })
  if (/Failed to load buffer/.test(said)) return t('it needs other files beside it; export it as one .glb file')
  if (e instanceof SaidError) return e.message
  // It only may look wrong, says Assets; here it is what keeps it from the stage.
  const unknown = facts.find((f) => f.is === 'unknown')
  return unknown ? t('it needs {extensions}, which the Studio does not know.', { extensions: named(unknown) }) : t('the file is damaged, or is not a glTF 2.0 model')
}
/** The same of a whole file: a .gltf is its description. */
async function factsIn(bytes = new ArrayBuffer(0)): Promise<ModelFact[]> {
  const facts = await factsOf(async (start, length) => bytes.slice(start, start + length))
  if (facts.length || new Uint8Array(bytes)[0] !== 0x7b) return facts
  try {
    return modelFacts(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return []
  }
}
