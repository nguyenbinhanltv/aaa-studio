// Step times of gate runs (tools/test/suite.sh writes work/logs/<name>.times.tsv): the slowest steps first.
//   node tools/test/times.mjs <name>... [--top <n>] [--by step|kind]
// Several names are added up per step (run time, wait time and runs), so a few runs show which steps cost the most.
// --by kind sums per kind of step: run (no slot), slot (one test slot), exclusive (every slot, frame times).
import { existsSync, readFileSync } from 'node:fs'

const args = process.argv.slice(2)
const opt = (name, fallback) => {
  const i = args.indexOf(name)
  if (i < 0) return fallback
  const v = args[i + 1]
  args.splice(i, 2)
  return v
}
const top = Number(opt('--top', 0))
const by = opt('--by', 'step')
const names = args
if (!names.length || !['step', 'kind'].includes(by)) {
  console.error('usage: node tools/test/times.mjs <name>... [--top <n>] [--by step|kind]')
  process.exit(2)
}

const rows = []
for (const name of names) {
  const file = `work/logs/${name}.times.tsv`
  if (!existsSync(file)) {
    console.error(`times.mjs: no ${file} (run the gate once with tools/test/suite.sh ${name})`)
    continue
  }
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/).slice(1)) {
    if (!line) continue
    const [start, kind, run, wait, exit, ...step] = line.split('\t')
    // The build folder is part of a step's command: drop it so runs of different names add up.
    rows.push({ start, kind, run: Number(run), wait: Number(wait), exit: Number(exit), step: step.join('\t').replaceAll(`work/${name}`, '<build>') })
  }
}
if (!rows.length) process.exit(names.length ? 0 : 2)

const groups = new Map()
for (const r of rows) {
  const key = by === 'kind' ? r.kind : r.step
  const g = groups.get(key) ?? { key, kind: r.kind, runs: 0, run: 0, wait: 0, failed: 0 }
  g.runs++
  g.run += r.run
  g.wait += r.wait
  if (r.exit !== 0) g.failed++
  groups.set(key, g)
}
const list = [...groups.values()].sort((a, b) => b.run - a.run)
const total = list.reduce((s, g) => ({ run: s.run + g.run, wait: s.wait + g.wait }), { run: 0, wait: 0 })
const min = (s) => (s / 60).toFixed(1)
const shown = top > 0 ? list.slice(0, top) : list
console.log(`--- step times (${names.join(', ')}): run ${min(total.run)} min, waiting for a slot ${min(total.wait)} min, ${rows.length} steps`)
console.log('    run s   wait s  runs  failed  ' + (by === 'kind' ? 'kind' : 'kind       step'))
for (const g of shown) {
  const cols = [g.run.toFixed(1).padStart(8), g.wait.toFixed(1).padStart(8), String(g.runs).padStart(5), String(g.failed).padStart(7)]
  console.log(`  ${cols.join(' ')}  ${by === 'kind' ? g.key : g.kind.padEnd(10) + ' ' + g.key}`)
}
if (shown.length < list.length) console.log(`  … ${list.length - shown.length} more (node tools/test/times.mjs ${names.join(' ')})`)
