// What the Studio cannot read in a model that an agent adds (HU19), in the answer to the call that brought the file: once, and
// written down nowhere. The page has the same in its two languages (apps/studio/project/unread.ts).
import { modelFacts, type ModelFact } from '../../packages/core/model-facts.ts'

/** It begins small, to stand after the name of the file. */
function words(f: ModelFact): string {
  if (f.is === 'packed') return `it is packed with ${f.with.join(' and ')}, which the Studio does not read, so it cannot be shown; export it without that`
  if (f.is === 'bones') return `it is a VRM without bones that every VRM needs, so it cannot be shown (${f.bones.join(', ')}); set them where it was made and export it again`
  if (f.is === 'unknown') return `it may look wrong: it needs ${f.extensions.join(', ')}, which the Studio does not know`
  return 'it may bend differently: some of its points hang on more than four bones, and the Studio uses the first four'
}
/** A sentence for each thing in the model with this description, the worst first; none for a sound one. */
export const unreadIn = (doc: Record<string, unknown> | null) => (doc ? modelFacts(doc).map(words) : [])
