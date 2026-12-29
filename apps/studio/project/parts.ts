// The Studio's own parts of the working document (extensions.ts), registered when the session loads.
import { MAPS } from '../../../packages/project-api/join'
import { t } from '../lang'
import { registerLooks } from './looks'
import { registerEdits } from './edits'
import { registerExtension, type DocumentExtension } from './extensions'
import { resources } from './installed'
import { projectKey, tellKept } from './storage'

const studioPage = () => !!(window as unknown as { __studio?: unknown }).__studio
let base = () => 0
/** The session tells the parts which revision a save starts from (session.ts). */
export function savingFrom(revision: () => number) {
  base = revision
}

/** The levels of the project's named cues (Integration.resources().cues), 0 to 2, set in the project panel. */
export const cueLevels: DocumentExtension<Record<string, number>> = {
  id: 'cue-levels',
  label: t('Project sound levels'),
  version: 1,
  limit: 64000,
  empty: () => ({}),
  valid: (d): d is Record<string, number> =>
    !!d &&
    typeof d === 'object' &&
    !Array.isArray(d) &&
    Object.entries(d).every(([k, v]) => /^[a-z0-9][a-z0-9_-]{0,63}$/.test(k) && typeof v === 'number' && v >= 0 && v <= 2),
  entries: true,
  words: (v) => Math.round(Number(v) * 100) + '%',
  apply(levels) {
    if (studioPage()) void resources().then((r) => r.levels?.(levels))
  },
}
registerExtension(cueLevels)
registerEdits(studioPage)
registerLooks(studioPage)

// These tools keep their presets in this browser (projectKey) and have done so since before document extensions. The
// session mirrors those keys whether or not the tool's code is loaded on the page: a preset made on an earlier page is
// saved, and a reset clears it. On a Studio page an opened document replaces them, and a save reads them; the launcher
// reads them only for a project's first save. New tools keep their part through capture() and add no row here; the VFX
// library's changed effects, what is laid on the characters' clips (effects, sounds, the marks of the motion check) and the
// motions given to them (docs/planning/motion-library.md) are the rows added since: a page that never loads their code still
// saves them. A tool on the page hears of the new content through onKept (storage.ts).
const MIRRORED = [
  ['vfx.presets', t('Skill VFX presets'), 'skillPresets'],
  ['shader.presets', 'Preset Shader', 'shaderPresets'],
  ['prism.presets', t('Pictures of the Prism room'), 'prismPresets'],
  ['vfx.effects', t('Changed effects of the VFX library'), 'effectTweaks'],
  ['vfx.placed', t('Effects placed on the characters'), 'effectPlacements'],
  ['sfx.placed', t('Sounds placed on the clips'), 'soundPlacements'],
  ['motion.meant', t('Places of the motion check marked as meant'), 'motionMeant'],
  ['motion.given', t('Motions given to the characters'), 'motionGiven'],
] as const
for (const [id, label, name] of MIRRORED) {
  // Read when used: the launcher names its project after this module loads (storage.ts manageOnPage).
  const key = () => projectKey(name)
  registerExtension<string>({
    id,
    label,
    version: 1,
    limit: 500000,
    empty: () => '',
    valid: (d): d is string => typeof d === 'string',
    // All are maps by name or id, but the Prism room's, which is a list in the order it was made, so one value.
    entries: MAPS.has(id) || undefined,
    kept: true,
    apply(data, revision) {
      if (revision <= 0 || !studioPage() || data === (localStorage.getItem(key()) ?? '')) return
      if (data) localStorage.setItem(key(), data)
      else localStorage.removeItem(key())
      tellKept(name)
    },
    capture: () => (studioPage() || base() === 0 ? localStorage.getItem(key()) ?? '' : undefined),
  })
}
