import { families, solve, shells, verify, angle } from '../engine.mjs'
import assert from 'node:assert/strict'
import { cpus } from 'node:os'
import { writeFileSync } from 'node:fs'
const seed = 570163
let x = seed
const random = () => (x = (Math.imul(1664525, x) + 1013904223) >>> 0) / 2 ** 32
const pick = (n) => Math.floor(n * random())
const catalog = Object.fromEntries(families.map((f) => [f, shells(f).map((s) => s.n)]))
const key = (f, indices) => f + ':' + indices.join(',')
function generate(i) {
  const family = families[i % 4]
  const group = ['zero', 'onGrid', 'offGrid'][Math.floor(i / 4) % 3]
  const z = group === 'zero' ? 0 : group === 'onGrid' ? 0.05 * (pick(11) - 5) : random() * 0.5 - 0.25
  const wavelength = 1.540598,
    tolerance = [0.006, 0.015, 0.03][pick(3)]
  const n = 5 + pick(6),
    missing = pick(3),
    extra = pick(3)
  const a = Math.max(4, 0.85 * Math.sqrt(catalog[family][n + missing - 1])) + random() * 2.8
  const list = catalog[family].slice(0, n + missing)
  for (let k = 0; k < missing; k++) list.splice(pick(list.length - 1), 1)
  const lines = list.map((N) => ({
    N,
    p:
      (360 / Math.PI) * Math.asin((wavelength * Math.sqrt(N)) / (2 * a)) +
      z +
      0.9 * tolerance * (2 * random() - 1),
  }))
  for (let k = 0; k < extra; k++) lines.push({ N: 0, p: 5 + 145 * random() })
  lines.sort((u, v) => u.p - v.p)
  const indices = lines.map((l) => l.N)
  const input = { peaks: lines.map((l) => l.p), wavelength, tolerance, zero: 0.25, missing, extra }
  return { input, planted: { family, indices, a, z }, group }
}
// Baseline: enumerate the first valid pairing under the same skip limits,
// anchor it exactly at z=0, then retain every continuation within tolerance.
function anchored(d) {
  const answers = new Set()
  for (const f of families) {
    const lines = catalog[f]
    function visit(i, j, m, e, a, ids) {
      if (i === d.peaks.length) {
        if (i - e >= 4) answers.add(key(f, ids))
        return
      }
      if (e < d.extra) visit(i + 1, j, m, e + 1, a, [...ids, 0])
      for (let skip = 0; skip <= d.missing - m; skip++) {
        const N = lines[j + skip],
          k = (d.wavelength * Math.sqrt(N)) / 2
        const pinned = a ?? k / Math.sin((d.peaks[i] * Math.PI) / 360)
        if (
          pinned < 2 ||
          pinned > 12 ||
          k > pinned ||
          Math.abs(angle(k, pinned) - d.peaks[i]) > d.tolerance + 1e-10
        )
          continue
        visit(i + 1, j + skip + 1, m + skip, e, pinned, [...ids, N])
      }
    }
    visit(0, 0, 0, 0, null, [])
  }
  return answers
}
function grid(d, steps) {
  const found = new Set()
  for (let j = -steps; j <= steps; j++) {
    const r = solve({ ...d, zero: 0, peaks: d.peaks.map((p) => p - 0.05 * j) })
    for (const s of r.solutions) found.add(key(s.family, s.indices))
  }
  return found
}
const methods = {
  anchored,
  fixed: (d) => grid(d, 0),
  grid: (d) => grid(d, 5),
  continuous: (d) => new Set(solve(d).solutions.map((s) => key(s.family, s.indices))),
}
const totals = {},
  timing = {},
  samples = {}
const corpus = Array.from({ length: 960 }, (_, i) => generate(i))
for (const [name, fn] of Object.entries(methods)) {
  const cells = {}
  const t = performance.now()
  for (const [i, { input, planted, group }] of corpus.entries()) {
    const set = fn(input)
    const truth = key(planted.family, planted.indices)
    const present = set.has(truth)
    const s = (cells[group] ??= {
      total: 0,
      retained: 0,
      uniqueCorrect: 0,
      ambiguous: 0,
      wrongOnly: 0,
      empty: 0,
    })
    s.total++
    if (present) s.retained++
    if (present && set.size === 1) s.uniqueCorrect++
    if (!set.size) s.empty++
    if (set.size > 1) s.ambiguous++
    if (!present && set.size) s.wrongOnly++
    if (!present || set.size > 1) {
      const kind = !present ? (set.size ? 'wrongOnly' : 'empty') : 'ambiguous'
      samples[name + '-' + kind] ??= { i, ...corpus[i], answers: [...set] }
    }
  }
  timing[name] = +(performance.now() - t).toFixed(2)
  totals[name] = cells
}
const peakMiB = process.resourceUsage().maxRSS / 1024
assert.ok(timing.continuous < 10000 && peakMiB < 384)
for (const { input, planted } of corpus) {
  const r = solve(input)
  verify(r)
  const target = r.solutions.find(
    (s) => key(s.family, s.indices) === key(planted.family, planted.indices),
  )
  assert.ok(
    target &&
      target.a[0] - 1e-9 <= planted.a &&
      target.a[1] + 1e-9 >= planted.a &&
      target.z[0] - 1e-9 <= planted.z &&
      target.z[1] + 1e-9 >= planted.z,
  )
}
if (process.argv[2])
  writeFileSync(
    process.argv[2],
    JSON.stringify(
      { node: process.version, platform: process.platform, cpu: cpus()[0].model, peakMiB, timing },
      null,
      2,
    ) + '\n',
  )
console.log(JSON.stringify({ seed, totals, samples }, null, 2))
