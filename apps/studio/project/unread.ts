// What the Studio cannot read in a model, in the words of the page (HU19): under the files waiting in Assets, beside a saved
// one, and on the stage in place of what a library says. Each begins small, to stand after the name of the file.
import { factsOf, type ModelFact } from '../../../packages/core/model-facts'
import { t } from '../lang'

export function unreadWords(f: ModelFact): string {
  if (f.is === 'packed') return t('it is packed with {with}, which the Studio does not read, so it cannot be shown. Export it without that.', { with: f.with.join(', ') })
  if (f.is === 'bones') return t('it is a VRM without bones that every VRM needs, so it cannot be shown: {bones}. Set them where it was made and export it again.', { bones: f.bones.join(', ') })
  if (f.is === 'unknown') return t('it may look wrong: it needs {extensions}, which the Studio does not know.', { extensions: f.extensions.join(', ') })
  return t('it may bend differently: some of its points hang on more than four bones, and the Studio uses the first four.')
}
/** Of a file on this computer: its first twenty bytes and its description are read, and no more. */
export const factsOfFile = (file: Blob) => factsOf((start, length) => file.slice(start, start + length).arrayBuffer())
