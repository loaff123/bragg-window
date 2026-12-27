import assert from 'node:assert/strict'
import { solve, nextLine, verify, describe, remedies, shells, angle } from '../engine.mjs'
import { sample } from '../examples.mjs'
import standards from '../standards.json' with { type: 'json' }
const get = (id) => solve(sample(standards, id))
for (const s of standards) {
  const r = get(s.name)
  assert.ok(verify(r))
  assert.equal(r.solutions.length, 1)
  const [v] = r.solutions
  assert.equal(v.family, s.family)
  assert.deepEqual(v.indices, s.indices)
  assert.ok(v.a[0] <= s.lattice && s.lattice <= v.a[1] && v.z[0] <= 0 && v.z[1] >= 0)
}
const shift = get('shift')
assert.equal(shift.solutions.length, 1)
const ss = shift.solutions[0]
const v = describe(shift.input, ss)
assert.deepEqual(v.outliers, [2])
assert.deepEqual(
  v.rows.filter((r) => r.i < 0).map((r) => r.n),
  [16],
)
assert.equal(ss.family, 'D')
assert.ok(ss.z[0] <= 0.16 && ss.z[1] >= 0.16)
assert.deepEqual(shells('D').find((s) => s.n === 27).hkl, [
  [3, 3, 3],
  [5, 1, 1],
])
assert.deepEqual(
  get('fork').solutions.map((s) => s.family),
  ['F', 'D'],
)
assert.deepEqual(
  get('six').solutions.map((s) => s.family),
  ['P', 'I'],
)
assert.deepEqual(
  get('seven').solutions.map((s) => s.family),
  ['I'],
)
assert.equal(get('fail').solutions.length, 0)
assert.deepEqual(
  remedies(get('fail')).map(({ missing, extra }) => [missing, extra]),
  [[1, 1]],
)
for (const id of ['shift', 'fork', 'six', 'seven', 'W', 'Ag', 'Si', 'fail']) {
  const r = get(id)
  for (const s of r.solutions) {
    const next = nextLine(r.input, s)
    if (!next) continue
    for (let j = 0; j <= 200; j++) {
      const a = j === 200 ? s.a[1] : s.a[0] + (j / 200) * (s.a[1] - s.a[0])
      for (const z of describe(r.input, s, a).offset) {
        const p = angle((r.input.wavelength * Math.sqrt(next.n)) / 2, a) + z
        assert.ok(p >= next.center[0] - 1e-9 && p <= next.center[1] + 1e-9)
      }
    }
  }
  assert.ok(verify(r))
  for (const s of r.solutions)
    for (let i = 0; i <= 100; i++) {
      const a = i === 100 ? s.a[1] : s.a[0] + ((s.a[1] - s.a[0]) * i) / 100
      const q = describe(r.input, s, a)
      assert.ok(q.offset[0] <= q.offset[1])
      assert.ok(q.rows.every((x) => x.i < 0 || Math.abs(x.residual) <= r.input.tolerance + 1e-9))
    }
}
const tangent = solve({
  peaks: [41.41, 60.125, 75.52, 89.875],
  wavelength: 1.125,
  zero: 0,
  tolerance: 0.125,
  extra: 0,
  missing: 0,
})
assert.ok(verify(tangent))
assert.equal(tangent.solutions.length, 1)
assert.ok(tangent.solutions[0].a.every((x) => Math.abs(x - 2.25) < 1e-12))
assert.equal(solve({ ...tangent.input, tolerance: 0.12499 }).solutions.length, 0)
let rejected = 0
function reject(fn) {
  assert.throws(fn, Error)
  rejected++
}
for (const change of [
  { wavelength: 0 },
  { zero: 2 },
  { tolerance: NaN },
  { extra: 3 },
  { missing: 1.5 },
  { missing: 5 },
  { keys: true },
  { peaks: [2, 3, 4, 5] },
  { peaks: [5, 5, 6, 7] },
  { peaks: [4, 9, 7, 11] },
  { peaks: Array(25).fill(1) },
  { peaks: [3, 4, NaN, 12] },
])
  reject(() => solve({ ...shift.input, ...change }))
for (const mutate of [
  (r) => r.solutions.pop(),
  (r) => r.stats.tested++,
  (r) => (r.solutions[0].family = 'I'),
  (r) => (r.solutions[0].indices[1] = 3),
  (r) => (r.solutions[0].point[1] = 0),
  (r) => (r.solutions[0].a[1] += 1e-4),
  (r) => r.solutions[0].z.reverse(),
  (r) => (r.input.zero = 0.01),
  (r) => (r.foreign = true),
]) {
  const fake = structuredClone(shift)
  mutate(fake)
  reject(() => verify(fake))
}
const fake = structuredClone(tangent)
fake.solutions[0].a = [2.2500000005, 2.2499999995]
reject(() => verify(fake))
reject(() => angle(3, 2))
reject(() => describe(shift.input, ss, 5.5))
console.log({ rejected, standards: 3, tangent: true })
const six = get('six')
const seventh = get('seven').input.peaks[6]
assert.deepEqual(
  six.solutions.map((s) => {
    const [l, h] = nextLine(six.input, s).center
    return seventh >= l - six.input.tolerance && seventh <= h + six.input.tolerance
  }),
  [false, true],
)
assert.equal(nextLine(shift.input, ss), null)

const dense = {
  peaks: shells('P')
    .slice(3, 27)
    .map(({ n }) => angle(0.2 * Math.sqrt(n), 11.99)),
  zero: 1,
  tolerance: 0.25,
  missing: 4,
  extra: 2,
  wavelength: 0.4,
}
const broad = solve({ ...dense, peaks: dense.peaks.slice(0, 20) })
assert.ok(verify(broad))
assert.equal(broad.solutions.length, 2577)
assert.throws(() => solve(dense), /too many explanations/)
console.log('Stress: 2577 verified assignments at 20 peaks, explicit refusal at 24.')
