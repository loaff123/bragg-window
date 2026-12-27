const DEG = 360 / Math.PI
const fail = (ok, code) => {
  if (!ok) throw Error(code)
}
const range = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi
export function validate(d) {
  fail(
    d &&
      typeof d === 'object' &&
      Object.keys(d).sort().join(',') === 'extra,missing,peaks,tolerance,wavelength,zero',
    'schema',
  )
  fail(Array.isArray(d.peaks) && range(d.peaks.length, 4, 24), 'count')
  for (const [i, p] of d.peaks.entries()) fail(range(p, 3, 170) && (!i || p > d.peaks[i - 1]), 'peaks')
  fail(range(d.wavelength, 0.4, 2.5), 'wavelength')
  fail(range(d.tolerance, 0.001, 0.25), 'tolerance')
  fail(range(d.zero, 0, 1), 'zero')
  for (const [name, limit] of [
    ['missing', 4],
    ['extra', 2],
  ])
    fail(Number.isInteger(d[name]) && range(d[name], 0, limit), name)
}
export const families = Object.freeze(['P', 'I', 'F', 'D'])
// Collapse coincident spacings. Keep all representatives up to signs and
// coordinate permutations, not just whichever triple occurred first.
function generate(f) {
  const lines = new Map()
  for (let h = 1; h <= 24; h++)
    for (let k = 0; k <= h; k++)
      for (let l = 0; l <= k; l++) {
        const n = h * h + k * k + l * l
        if (n >= 625) continue
        const mixed = (h - k) % 2 || (k - l) % 2
        if (f === 'I' && (h + k + l) % 2) continue
        if ((f === 'F' || f === 'D') && mixed) continue
        if (f === 'D' && !(h % 2) && (h + k + l) % 4) continue
        if (!lines.has(n)) lines.set(n, [])
        lines.get(n).push([h, k, l])
      }
  const result = Array.from(lines, ([n, hkl]) => ({ n, hkl })).sort((a, b) => a.n - b.n)
  fail(result.length >= 29, 'shell coverage')
  return result.slice(0, 29)
}
const catalogue = new Map(families.map((f) => [f, generate(f)]))
export const shells = (f) => structuredClone(catalogue.get(f))
export function angle(k, a) {
  fail(Number.isFinite(k) && k > 0 && Number.isFinite(a) && a >= k, 'Bragg domain')
  return Math.asin(k / a) * DEG
}
const scale = (w, n) => (w * Math.sqrt(n)) / 2
const invert = (k, p) => k / Math.sin(p / DEG)
// The larger line's angle minus the smaller one's decreases strictly
// with a. Solve asin(v/a)-asin(u/a)=d without a grid.
function crossing(u, v, d) {
  const r = d / DEG
  return Math.hypot(u, (v - u * Math.cos(r)) / Math.sin(r))
}
function extend(d, prev, p, v, lo, hi) {
  const t = d.tolerance
  lo = Math.max(lo, invert(v, p + t + d.zero))
  hi = Math.min(hi, invert(v, p - t - d.zero))
  if (lo - hi > 1e-12) return null
  for (const { p: q, k: u } of prev) {
    const lower = p - q - 2 * t,
      upper = p - q + 2 * t
    const max = DEG * Math.acos(u / v)
    if (lower > max) return null
    if (upper < max) lo = Math.max(lo, crossing(u, v, upper))
    if (lower > 0) hi = Math.min(hi, crossing(u, v, lower))
    if (lo - hi > 1e-12) return null
  }
  // Two algebraically equal endpoints can round to opposite sides.
  // Collapse only a roundoff-sized inversion. Check actual angles below.
  if (lo > hi) {
    const a = Math.max(2, Math.min(12, (lo + hi) / 2))
    return [a, a]
  }
  return [lo, hi]
}
function section(d, matched, a) {
  let low = -d.zero,
    high = d.zero
  for (const { k, p } of matched) {
    const z = p - angle(k, a)
    low = Math.max(low, z - d.tolerance)
    high = Math.min(high, z + d.tolerance)
  }
  return [low, high]
}
function record(d, family, matched, indices, lo, hi) {
  const a = (lo + hi) / 2
  const [left, right] = section(d, matched, a)
  fail(left <= right + 1e-9, 'numeric resolution')
  const z = Math.max(-d.zero, Math.min(d.zero, (left + right) / 2))
  const min = section(d, matched, lo)[0],
    max = section(d, matched, hi)[1]
  fail(min <= max + 1e-9, 'numeric projection')
  return {
    family,
    indices: [...indices],
    a: [lo, hi],
    z: [Math.min(min, z), Math.max(max, z)],
    point: [a, z],
  }
}
export function solve(input) {
  validate(input)
  const d = structuredClone(input)
  const solutions = [],
    stats = { tested: 0, pruned: 0 }
  const count = d.peaks.length
  for (const family of families) {
    const lines = catalogue.get(family)
    const matched = [],
      indices = []
    function visit(i, j, skipped, dropped, lo, hi) {
      if (matched.length + count - i < 4) return
      if (i === count) {
        fail(solutions.length < 5000, 'too many explanations')
        solutions.push(record(d, family, matched, indices, lo, hi))
        return
      }
      if (dropped < d.extra) {
        indices.push(0)
        visit(i + 1, j, skipped, dropped + 1, lo, hi)
        indices.pop()
      }
      for (let skip = 0; skip <= d.missing - skipped; skip++) {
        fail(++stats.tested <= 500000, 'search budget')
        const n = lines[j + skip].n,
          k = scale(d.wavelength, n),
          p = d.peaks[i]
        const span = extend(d, matched, p, k, lo, hi)
        if (!span) {
          stats.pruned++
          continue
        }
        indices.push(n)
        matched.push({ p, k })
        visit(i + 1, j + skip + 1, skipped + skip, dropped, ...span)
        matched.pop()
        indices.pop()
      }
    }
    visit(0, 0, 0, 0, 2, 12)
  }
  // Stable enumeration order within equal counts. No preference by intensity.
  solutions.sort((a, b) => a.indices.filter((x) => !x).length - b.indices.filter((x) => !x).length)
  return { format: 'bragg-window/1', input: d, solutions, stats }
}
export function describe(input, solution, a = solution.point[0]) {
  validate(input)
  const { family, indices } = solution
  const lines = catalogue.get(family),
    used = indices.filter(Boolean)
  const last = lines.findIndex((line) => line.n === used.at(-1))
  const matched = []
  const byLine = lines.slice(0, last + 1).map(({ n, hkl }) => {
    const i = indices.indexOf(n),
      k = scale(input.wavelength, n)
    if (i >= 0) matched.push({ k, p: input.peaks[i] })
    return { n, hkl, i, ideal: angle(k, a) }
  })
  const [l, h] = section(input, matched, a)
  fail(l <= h + 1e-9 && a >= solution.a[0] && a <= solution.a[1], 'outside solution')
  const z = Math.max(-input.zero, Math.min(input.zero, (l + h) / 2))
  const rows = byLine.map((row) => ({
    ...row,
    predicted: row.ideal + z,
    residual: row.i < 0 ? null : input.peaks[row.i] - row.ideal - z,
  }))
  const outliers = indices.flatMap((n, i) => (n ? [] : [i]))
  return { a, z, offset: l <= h ? [l, h] : [z, z], rows, outliers, missing: rows.length - used.length }
}
export function verify(r) {
  fail(r?.format === 'bragg-window/1', 'format')
  const expected = solve(r.input)
  function same(a, b, key) {
    if (typeof a === 'number')
      return (
        Number.isFinite(b) && (['a', 'z', 'point'].includes(key) ? Math.abs(a - b) <= 1e-9 : a === b)
      )
    if (Array.isArray(a))
      return Array.isArray(b) && a.length === b.length && a.every((v, i) => same(v, b[i], key))
    if (a && typeof a === 'object')
      return (
        b &&
        typeof b === 'object' &&
        !Array.isArray(b) &&
        Object.keys(b).length === Object.keys(a).length &&
        Object.keys(a).every((k) => Object.hasOwn(b, k) && same(a[k], b[k], k))
      )
    return a === b
  }
  fail(same(expected, r), 'report mismatch')
  for (const s of r.solutions) {
    const [a, z] = s.point
    fail(
      s.a[0] >= 2 && s.a[1] <= 12 && s.z[0] >= -r.input.zero && s.z[1] <= r.input.zero,
      'projection domain',
    )
    fail(range(a, ...s.a) && range(z, ...s.z), 'witness')
    for (const edge of s.a) describe(r.input, s, edge)
    for (const [i, n] of s.indices.entries())
      if (n) {
        const err = angle(scale(r.input.wavelength, n), a) + z - r.input.peaks[i]
        fail(Math.abs(err) <= r.input.tolerance + 1e-9, 'witness')
      }
  }
  return true
}

// Diagnostic only. Show non-dominated increases of the two skip budgets.
// A proposed increase is never applied without a fresh solve.
export function remedies(report) {
  if (report.solutions.length) return []
  const d = report.input
  const expanded = { ...d, missing: 4, extra: 2 }
  const budget = new Map()
  for (const s of solve(expanded).solutions) {
    const v = describe(expanded, s)
    const extra = Math.max(d.extra, v.outliers.length),
      missing = Math.max(d.missing, v.missing)
    const key = missing + ':' + extra
    if (!budget.has(key)) budget.set(key, { missing, extra, examples: 0 })
    budget.get(key).examples++
  }
  const all = [...budget.values()]
  return all.filter((x) => !all.some((y) => x !== y && y.extra <= x.extra && y.missing <= x.missing))
}

// Project the next allowed line using the same (a,z) pairs as the fit.
// Relative to each earlier line, its separation decreases with a.
// Both envelopes therefore decrease, so the extrema occur at opposite ends.
export function nextLine(input, solution) {
  const [lo, hi] = solution.a
  const first = describe(input, solution, lo)
  const line = catalogue.get(solution.family)[first.rows.length]
  const k = scale(input.wavelength, line.n)
  if (k > lo) return null // Outside the Bragg domain for at least part of this cell range.
  const last = describe(input, solution, hi)
  const low = angle(k, hi) + last.offset[0],
    high = angle(k, lo) + first.offset[1]
  return { n: line.n, center: [Math.min(low, high), Math.max(low, high)] }
}
