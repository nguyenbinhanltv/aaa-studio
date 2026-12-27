// The sweep (tests/lib/studio-sweep.mjs) over harbour: every target, layer, item, command, choice and control of the Studio, and
// the dev server.
//   node tests/studio-sweep.mjs <buildDir> [record|strict] [boot ui items commands controls shots dev] [--dark] [--shots <dir>] [--out <file.json>]
import './lib/harbour.mjs'
import { sweep } from './lib/studio-sweep.mjs'

await sweep({ item: 'keeper', usage: 'node tests/studio-sweep.mjs' })
