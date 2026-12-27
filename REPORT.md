# How much can a peak list determine?

## Scope

A small angular zero error propagates through the inferred lattice spacing. Missing lines introduce a second ambiguity, since the first observed line need not be the first allowed line. [XRD for the analyst, chapter 8.1](https://imf.ucmerced.edu/sites/g/files/ufvvjh1081/f/page/documents/x-ray_powder_diffraction.pdf#page=72) discusses indexing, zero error, impurities and established programs such as DICVOL and TREOR. This teaching experiment asks which explanations survive explicit bounds. No comparative claim against general crystallographic indexing software or classroom learning study is made.

## Search and reconstruction

The shared JavaScript module engine.mjs generates distinct N = h² + k² + l² for nonzero integer triples. P accepts all triples. I requires even sum. F requires equal parity. D also requires an all-even sum to be divisible by four for an ideal diamond basis with identical sites. This last rule is basis specific. Signs and permutations preserve the tests. Inequivalent representatives at one spacing stay together, such as (333) and (511). The first 29 shells fall below N = 625, covered by enumerating through h = 24 with h ≥ k ≥ l ≥ 0. At most 24 matches plus 4 gaps consume 28 shells. One more supports prediction.

Depth-first search either skips an observation or pairs it with a later allowed shell, charging skipped shells up to each match. Unobserved shells after the last match cost nothing. At least four pairs must survive. Ordering by the count of unmatched observations is a browsing convenience. The result contains no probabilities. Worst-case enumeration is combinatorial. Above 500,000 attempted extensions or 5,000 solutions the solver throws and returns no partial list.

Let K = 360/π, u = λ√N/2 and f(u,a) = K asin(u/a). For measured p with tolerance t, the common zero z must lie in [p − t − f, p + t − f]. The global shift range is [−Z,Z]. Intervals on the line have a common point exactly when all pairs intersect.

1. Comparing each constraint with the global range bounds a between u/sin((p+t+Z)/K) and u/sin((p−t−Z)/K), intersected with [2,12]. Input bounds keep the angular inversions in the physical domain.
2. For u < v the positive difference f(v,a) − f(u,a) decreases strictly with a. The derivative in a is more negative at larger u. The difference must lie within 2t of the observed separation. At the domain boundary its maximum is K acos(u/v). For an interior crossing D set d = D/K. Expanding sin(asin(u/a)+d) gives a = hypot(u,(v−u cos d)/sin d). Each comparison tightens an interval. An empty prefix stays empty under extension.
3. The surviving a interval is the projection. Both bounds on z increase weakly with a. Evaluate the lower bound at the left and upper bound at the right for the second projection. To get a feasible pair, choose one a and intersect the actual z intervals again. The UI samples 61 slices for drawing only. The numerical display and CSV use the selected slice directly.
4. Add the next allowed line's f to both z envelopes. Each summed envelope decreases, because it combines differences with earlier lines and the decreasing f plus a constant. The next centre range therefore uses the right edge's lowest shift and the left edge's highest shift. Hide the prediction if the line leaves the Bragg domain anywhere in the interval. This prediction excludes measurement error, may extend beyond the scan and assumes the next line is visible.

Calculations use double precision. An inverted interval within 1e−12 Å can collapse to a point. Numerical checks allow 1e−9° slack. A regression case at a = 2.25 Å lost its sole answer before this fix. Lowering t from 0.125° to 0.12499° gives an empty set. This is a numerical search without formal interval rounding guarantees.

In JSON, indices holds N in input order with 0 marking extras. The a and z arrays are projections and point holds one joint witness. Verification recomputes the report including order and counters, allows 1e−9 absolute differences for projections and witnesses, and checks physical residuals. It establishes consistency with the embedded input. Data provenance remains the caller's responsibility.

## Evidence

- All three [NBS tables](NOTICE.md) returned the recorded indices and contained the published a and zero offset at t = 0.005°, Z = 0.25°, no skips. These are historical calculated values. The six-line W example aliases N = 1…6 with N = 2,4,…12. The seventh tabulated angle 131.171° lies inside I's centre range 131.1599–131.1805° and outside P's 153.5062–153.5609°. At five Si lines with two gaps F and D can agree.
- The Python reference enumerated a signed reciprocal cube and 116,080 ordered pairings over 168 seeded cases (795109) and six fixtures. It minimised the worst residual numerically and bisected the feasible edges. The full assignment sets agreed, covering 180 solutions, 35 empty lists and 39 ambiguous lists. Maximum endpoint differences were 4.45e−15 Å and 3.56e−14° rounded upward. The reference rejected 12 corruptions. JavaScript rejected 24 malformed inputs, results or operations. A broad 20-line case yielded 2,577 assignments and extending it to 24 tripped the explicit output cap.
- Chromium 156 at 1280×940 and 390×844 exercised both languages, touch emulation, keyboard endpoints, alternatives, predictions, failed and edited inputs, remedy selection, 172-way navigation, CSV and JSON downloads and refresh. Local tests found no console errors, unexpected requests or automated axe violations under the selected WCAG tags. Other engines, physical phones and manual screen reader use remain untested.

## Controlled comparison

Seed 570163 generates 960 peak lists. Each has 5–10 matched lines, 0–2 missing and 0–2 additional lines, up to 90% of the selected tolerance in independent uniform noise, and a common shift within ±0.25°. Each 320-case group balances P, I, F and D. The on-grid group samples 11 offsets including zero. The off-grid group draws continuously. Every method gets the same ordered angles, true skip budgets and tolerances on one CPU thread. The anchor fixes a from the first paired peak at zero shift, trying each permissible starting pair. The fixed method allows continuous a at zero. The grid unions 11 such searches spaced 0.05° apart.

| Method | Zero retained | On-grid retained | Off-grid retained | Total time (ms) |
|---|---:|---:|---:|---:|
| Anchor | 57 | 9 | 8 | 10.29 |
| Fixed | 320 | 33 | 47 | 19.42 |
| Grid | 320 | 320 | 221 | 80.94 |
| Continuous | 320 | 320 | 320 | 25.64 |

Retention requires the exact planted rule and assignment to appear among the answers. It allows ambiguity. The continuous method returned the planted assignment as its sole answer in 291, 293 and 292 cases respectively. The grid tied retention in two groups. The anchor ran fastest. The generator satisfies the continuous model by construction, so retention tests implementation and the effects of restrictions. It says little about real scans with model mismatch.

[Raw counts and counterexamples](study.json) include reproducible inputs. [Recorded timings](performance.json) are one sequential pass on Linux, Node 24.22.3, AMD EPYC 9V74. Peak process RSS through the comparison was 42.89 MiB rounded up. Timings include answer collection and scoring, exclude corpus generation and subsequent checks, and depend on JIT warm-up and method order. They are indicative only.
