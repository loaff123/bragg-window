"""Independent exhaustive oracle for Bragg Window. Python standard library only."""
from copy import deepcopy
from itertools import combinations, product
import json
from math import asin, degrees, isfinite, radians, sin, sqrt
from pathlib import Path
from random import Random
import subprocess
import sys

SEED = 795109
COUNT = 168
ROOT = Path(__file__).resolve().parents[1]
EPS = 2e-10


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def make_shells():
    # Enumerate a signed reciprocal cube, then truncate to its inscribed ball.
    # Squared norms collapse all coincidences, including inequivalent triples.
    result = {f: set() for f in 'PIFD'}
    for h, k, l in product(range(-12, 13), repeat=3):
        n = h*h + k*k + l*l
        if not 0 < n <= 144:
            continue
        result['P'].add(n)
        if (h + k + l) % 2 == 0:
            result['I'].add(n)
        if h % 2 == k % 2 == l % 2:
            result['F'].add(n)
            if h % 2 or (h + k + l) % 4 == 0:
                result['D'].add(n)
    require(min(map(len, result.values())) >= 28, 'incomplete shell catalog')
    return {f: sorted(ns) for f, ns in result.items()}


SHELLS = make_shells()


def angle(q, a):
    return degrees(2 * asin(q / a))


def bounds(pairs, low, high, limit, tolerance):
    """Minimise the worst absolute residual numerically, then bracket its sublevel."""
    def residuals(a):
        values = [obs - angle(q, a) for obs, q in pairs]
        return min(values), max(values)

    def cost(a):
        mn, mx = residuals(a)
        # Best common translation is the midrange clipped to the allowed interval.
        shift = min(limit, max(-limit, (mn + mx) / 2))
        return max(mx - shift, shift - mn)

    # Each residual increases with a. For distinct q the difference of two
    # residuals is strictly monotone. The minimised cost is the maximum of
    # the half-range and the two one-sided overflow terms. Thus its sublevels
    # are intervals and a ternary search locates the minimum without solving
    # any pairwise Bragg intersection analytically.
    left, right = low, high
    for _ in range(92):
        x = left + (right-left) / 3
        y = right - (right-left) / 3
        if cost(x) <= cost(y):
            right = y
        else:
            left = x
    pivot = min([low, (left + right)/2, high], key=cost)
    if cost(pivot) > tolerance + EPS:
        return None

    def edge(outside):
        if cost(outside) <= tolerance:
            return outside
        inside = pivot
        for _ in range(60):
            mid = (outside + inside)/2
            if cost(mid) > tolerance:
                outside = mid
            else:
                inside = mid
        return inside

    lo, hi = edge(low), edge(high)
    # The shift interval slides monotonically to the right as a increases.
    return ([lo, hi], [max(-limit, residuals(lo)[1] - tolerance),
                      min(limit, residuals(hi)[0] + tolerance)])


def exhaustive(case):
    y = case['peaks']
    limit, tol = case['zero'], case['tolerance']
    radius = limit + tol
    answers = {}
    visited = 0
    for family, catalog in SHELLS.items():
        # Cheap rejection only. Each individual peak alone must allow a.
        q = {n: case['wavelength'] * sqrt(n)/2 for n in catalog[:len(y)+case['missing']]}
        broad = {(i, n): (v / sin(radians((obs + radius)/2)),
                          v / sin(radians((obs - radius)/2)))
                 for n, v in q.items() for i, obs in enumerate(y)}
        for count in range(max(4, len(y)-case['extra']), len(y)+1):
            patterns = list(combinations(catalog[:count+case['missing']], count))
            for peaks in combinations(range(len(y)), count):
                for pattern in patterns:
                    visited += 1
                    lo, hi = 2.0, 12.0
                    for key in zip(peaks, pattern):
                        a, b = broad[key]
                        lo, hi = max(a, lo), min(b, hi)
                        if lo > hi + 1e-13:
                            break
                    else:
                        if hi < lo:
                            lo = hi = (lo + hi) / 2
                        pairs = [(y[i], q[n]) for i, n in zip(peaks, pattern)]
                        region = bounds(pairs, lo, hi, limit, tol)
                        if region:
                            ids = [0] * len(y)
                            for i, n in zip(peaks, pattern):
                                ids[i] = n
                            answers[family, tuple(ids)] = region
    return answers, visited


def fixtures():
    def known(family, a, wavelength, zero, count, tolerance):
        peaks = [angle(wavelength * sqrt(n)/2, a) + zero for n in SHELLS[family][:count]]
        return dict(peaks=peaks, wavelength=wavelength, tolerance=tolerance,
                    zero=abs(zero), missing=0, extra=0)

    yield known('P', 4.5, 1.54, 0, 4, .001)  # Also I at a times sqrt(2).
    yield known('D', 12., 1.54, 1., 24, .001)
    yield known('I', 2., .4, -1., 6, .25)
    yield known('F', 10., 2.5, -.75, 9, .001)
    yield dict(peaks=[3, 4, 5, 170], wavelength=1., tolerance=.02,
               zero=.5, missing=4, extra=2)
    # The N=4 and N=8 angles are exactly 60 and 90 at a=2. Their
    # opposite tolerance limits pin the projection to one point.
    yield dict(peaks=[59.875, 67.9756, 75.52249, 90.125], wavelength=1.,
               tolerance=.125, zero=0., missing=3, extra=0)


def generated():
    rng = Random(SEED)
    for i in range(COUNT):
        n = rng.randint(4, 7)
        wavelength = rng.uniform(.9, 1.65)
        tol = rng.choice([.001, .01, .03, .1, .25])
        zero = rng.choice([0., .15, .65, 1.])
        missing = rng.randint(0, 2)
        extra = rng.randint(0, 2)
        if i % 5 == 0:
            peaks = sorted(rng.uniform(3, 170) for _ in range(n))
        else:
            family = rng.choice('PIFD')
            block = SHELLS[family][:n+missing]
            indices = sorted(rng.sample(block[:-1], n-1)) + [block[-1]]
            lattice = rng.uniform(max(4., wavelength * sqrt(block[-1]) * .53), 8.)
            shift = rng.uniform(-zero, zero)
            peaks = [angle(wavelength * sqrt(k)/2, lattice) + shift + rng.uniform(-.95, .95)*tol
                     for k in indices]
            peaks.extend(rng.uniform(3, 170) for _ in range(extra))
            peaks.sort()
        yield dict(peaks=peaks, wavelength=wavelength, tolerance=tol,
                   zero=zero, missing=missing, extra=extra)


def finite_pair(values):
    return (type(values) is list and len(values) == 2
            and all(type(v) in (int, float) and isfinite(v) for v in values))


def check(case, expected, output):
    require(output['input'] == case, 'input')
    seen = set()
    errors = [0., 0.]
    for row in output['solutions']:
        ids = row['indices']
        require(type(ids) is list and all(type(n) is int for n in ids), 'indices')
        key = row['family'], tuple(ids)
        require(key in expected, 'invented')
        require(key not in seen, 'duplicate')
        seen.add(key)
        for j, (field, threshold) in enumerate([('a', 1e-7), ('z', 1e-6)]):
            require(finite_pair(row[field]), 'invalid ' + field)
            diff = max(abs(x - y) for x, y in zip(row[field], expected[key][j]))
            require(diff <= threshold, 'boundary ' + field)
            errors[j] = max(errors[j], diff)
        require(finite_pair(row['point']), 'invalid point')
        a, z = row['point']
        require(2 - EPS <= a <= 12 + EPS and abs(z) <= case['zero'] + EPS, 'point limits')
        for obs, n in zip(case['peaks'], ids):
            if n:
                q = case['wavelength'] * sqrt(n)/2
                require(q <= a and abs(angle(q, a) + z - obs) <= case['tolerance'] + 1e-8,
                        'point residual')
    require(seen == expected.keys(), 'missing')
    return errors


def negative_controls(case, expected, output):
    tests = [('input', ('input', 'zero'), .123),
             ('missing', ('solutions',), output['solutions'][1:]),
             ('duplicate', ('solutions',), output['solutions'] * 2)]
    for field, v, why in [('indices', [0]*4, 'invented'), ('family', 'X', 'invented'),
                          ('indices', [True, 2, 3, 4], 'indices'),
                          ('a', [1., 2.], 'boundary a'), ('z', [0., .001], 'boundary z'),
                          ('z', [0., float('inf')], 'invalid z'),
                          ('point', [3.5, 0.], 'point residual'),
                          ('point', [13., 0.], 'point limits'),
                          ('point', [None, 0.], 'invalid point')]:
        tests.append((why, ('solutions', 0, field), v))
    for why, path, value in tests:
        bad = deepcopy(output)
        target = bad
        for step in path[:-1]:
            target = target[step]
        target[path[-1]] = value
        try:
            check(case, expected, bad)
        except ValueError as e:
            require(str(e) == why, 'unexpected rejection ' + str(e))
        else:
            raise AssertionError('missed ' + why)
    return len(tests)


def main():
    special = list(fixtures())
    cases = special + list(generated())
    bridge = """
    import {readFileSync} from 'node:fs'
    import {solve} from './engine.mjs'
    const cases = JSON.parse(readFileSync(0,'utf8'))
    console.log(JSON.stringify(cases.map(c => solve(c))))
    """
    outputs = json.loads(subprocess.run(
        ['node', '--input-type=module', '-e', bridge], cwd=ROOT, input=json.dumps(cases),
        text=True, stdout=subprocess.PIPE, check=True).stdout)
    require(len(cases) == len(outputs), 'case count')
    total = scanned = empty = ambiguous = mixed = 0
    errors = [0., 0.]
    for i, (case, report) in enumerate(zip(cases, outputs)):
        expected, count = exhaustive(case)
        try:
            delta = check(case, expected, report)
            if i == 0:
                require(len(expected) >= 2, 'alias case')
                rejected = negative_controls(case, expected, report)
            if i >= len(special) and (i-len(special)) % 5:
                require(expected, 'planted assignment absent')
        except Exception:
            print(json.dumps(dict(index=i, case=case, expected=len(expected))), file=sys.stderr)
            raise
        scanned += count
        total += len(expected)
        empty += not expected
        ambiguous += len(expected) > 1
        mixed += bool(expected and case['zero'] and case['extra'] and case['missing'])
        errors = [max(a, b) for a, b in zip(errors, delta)]
    print(json.dumps(dict(seed=SEED, generated=COUNT, fixtures=len(special), scanned=scanned,
                          solutions=total, empty=empty, ambiguous=ambiguous, mixed=mixed,
                          max_a_error=errors[0], max_z_error=errors[1], rejected=rejected)))


if __name__ == '__main__':
    main()
