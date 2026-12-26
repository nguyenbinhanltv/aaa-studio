// HU7: the file of a saved model comes back out, byte for byte as the project keeps it: for Blender, another program or
// another project. A finished character has its own way out in the workshop, which asks for its author first, and whoever was
// let into somebody else's project is not offered this one.
import { t } from '../lang'
import { isVrm } from '../characters/is-vrm'
import { toast } from '../toast'
import type { Command } from '../ui/commands'
import { saveFile } from '../ui/download'
import { projectErrorWords } from './errors'
import { lastSaved, modelBytes } from './session'
import { ownerName, shared } from './shared'

/** A saved model at one of its versions, and what it is called. */
interface Wanted {
  id: string
  rev: number
  label: string
}
/** The saved models at the version in use: a row each in Ctrl+K. */
export const modelFiles = () => (lastSaved()?.state.models ?? []).map(({ id, rev, label }) => ({ args: { id, rev, label } satisfies Wanted, label }))

export const downloadCommand: Command = {
  id: 'model.download',
  title: t('Download a model'),
  group: t("The project's models"),
  enabled: () => !shared(),
  why: () => t('Only {owner} can take a model out of this project', { owner: ownerName() }),
  async run(at) {
    const { id, rev, label } = at as Wanted
    // A large one from a server takes its time; from this computer it is there before a message could be read.
    let close = () => {}
    const slow = setTimeout(() => (close = toast(t('Getting {name}…', { name: label }))), 700)
    try {
      const bytes = await modelBytes(id, rev)
      // Named as it is called, with the ending of what it holds, once: Blender and VRM programs go by it.
      saveFile((label.replace(/(\s*\.(glb|vrm))*\s*$/i, '').trim() || id) + (isVrm(bytes) ? '.vrm' : '.glb'), new Blob([bytes], { type: 'model/gltf-binary' }))
    } catch (e) {
      toast(projectErrorWords(e), { error: true })
    } finally {
      clearTimeout(slow)
      close()
    }
  },
}
