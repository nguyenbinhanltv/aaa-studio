// The sweep (tests/lib/studio-sweep.mjs) over Studio Demo: every target, layer, item, command, choice and control of the
// Studio with this package in it, and nothing of the old game's HUD or words outside the Phòng tập.
//   node projects/studio-demo/tests/browser/sweep.mjs <buildDir> [record|strict] [boot ui items commands controls shots dev] [--out <file.json>]
import { sweep } from '../../../../tests/lib/studio-sweep.mjs'

await sweep({
  item: 'hiyuki',
  legacy: ['VESPER', 'Synchronizing', 'Combat Test', 'Reset Fight', 'Tacet Construct', 'Lv. 90', 'Lv. 80', 'Qin Heart', 'Sword Cadence', 'Victory'],
  usage: 'node projects/studio-demo/tests/browser/sweep.mjs',
})
