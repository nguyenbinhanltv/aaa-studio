// Input to the library's picture sheet. A change in a shared shader can affect every cell.
// Ignore checkout line endings so the same index works on Windows and Linux.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { REVISION } from 'three'
import spells from '../../packages/vfx/spells/catalog.json' with { type: 'json' }

export function studioSpells() {
  const code = (name) => readFileSync(`packages/vfx/spells/${name}.mjs`, 'utf8').replaceAll('\r\n', '\n')
  const shared = ['core', 'kit', 'blade', 'water', 'fire', 'film'].map(code).join('\n')
  const assets = spells.map((e) => ({
    ...e,
    sha256: createHash('sha256').update(shared).update(code(e.id.slice('studio-'.length))).update(JSON.stringify(e)).digest('hex'),
  }))
  return { three: `0.${REVISION}.0`, assets }
}
