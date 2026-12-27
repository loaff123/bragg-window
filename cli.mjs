import { readFileSync, statSync } from 'node:fs'
import { solve, nextLine, describe, verify, remedies } from './engine.mjs'
import { sample } from './examples.mjs'
import standards from './standards.json' with { type: 'json' }
const usage =
  'node cli.mjs [--json | --demo] [shift|fork|six|seven|fail|W|Ag|Si|input.json] or node cli.mjs --verify report.json'
function read(file, size) {
  const s = statSync(file)
  if (!s.isFile() || s.size > size) throw Error('file type or size')
  return JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(readFileSync(file)))
}
function run([op = '--demo', source, ...args]) {
  if (op === '--help') return console.log(usage)
  if (args.length || !['--demo', '--json', '--verify'].includes(op)) throw Error(usage)
  if (op === '--verify') {
    if (!source) throw Error(usage)
    verify(read(source, 5000000))
    return console.log('Verified all assignments, bounds and joint witnesses.')
  }
  const input = source?.endsWith('.json') ? read(source, 16384) : sample(standards, source || 'shift')
  const r = solve(input)
  verify(r)
  if (op === '--json') return console.log(JSON.stringify(r, null, 2))
  console.log('Feasible assignments: ' + r.solutions.length)
  if (!r.solutions.length) {
    for (const x of remedies(r)) console.log('Try missing=' + x.missing + ', extra=' + x.extra)
  }
  for (const s of r.solutions) {
    const v = describe(input, s)
    const span = (xs) => xs.map((x) => x.toFixed(7)).join(' to ')
    console.log(s.family + ' | a: ' + span(s.a) + ' A | zero: ' + span(s.z) + ' deg')
    console.log('Joint witness: ' + v.a.toFixed(7) + ' A, ' + v.z.toFixed(7) + ' deg')
    console.log('N in peak order: ' + s.indices.join(' '))
    console.log(
      'Missing N: ' +
        (v.rows
          .filter((x) => x.i < 0)
          .map((x) => x.n)
          .join(' ') || 'none') +
        ' | extra angles: ' +
        (v.outliers.map((i) => input.peaks[i]).join(' ') || 'none'),
    )
    const next = nextLine(input, s)
    if (next) console.log('Next allowed N=' + next.n + ' | center: ' + span(next.center) + ' deg')
  }
}
try {
  run(process.argv.slice(2))
} catch (e) {
  console.error(e.code || e.message)
  process.exitCode = 1
}
