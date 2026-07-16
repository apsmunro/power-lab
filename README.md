# Power Lab

Statistical power calculations for experimental designs, in the browser,
solvable in any direction: power from N, N from power, minimum detectable
effect from both. Sliders update live; the code behind every number is one
click away.

## Architecture

The whole app rests on one idea: each experimental design defines exactly
one pure function,

```
power = f(n, effect, alpha, ...design parameters)
```

declared through the `Design` interface in `src/lib/design.ts`. Because
power is monotone in each input, every "flipped" calculation (required N,
detectable effect) is the *same* function inverted by bisection
(`src/lib/solve.ts`). There are no per-direction formulas to keep in sync.

Two engine layers:

- **Analytic, TypeScript** (live sliders): every design's power comes
  from a closed form or exact quadrature — noncentral t/F, normal
  approximations, GLS variances.
- **Simulation, TypeScript** (the "verify by simulation" panel):
  designs that implement `simulate()` can run thousands of complete
  fake trials — data generated under the current settings by a seeded
  RNG (`lib/rng.ts`, xoshiro128**), analysed by the design's actual
  test — and compare the rejection fraction to the analytic answer.
  The two numbers come from unrelated code, so agreement is evidence.

An earlier plan ran the simulation tier in webR. Dropped: the analyses
these designs need (t-tests on differences, known-variance GLS) are
small enough to implement and validate directly, and native TypeScript
keeps 20,000-trial runs under a second, works offline, and leaves the
simulation code readable in the audit panel like everything else.

## Auditability

The results are only as good as the code, so the code is part of the UI:
the "Audit this calculation" panel embeds the actual engine source from the
running build (Vite `?raw` imports — the displayed text cannot drift from
what executed). Numerical choices favor verifiability: the noncentral t is
a three-line probability integral evaluated by quadrature, not an opaque
series algorithm, and inversion is plain bisection.

## Correctness

`npm test` runs the validation suite:

- external reference cases against R `pwr::pwr.t.test` and Cohen (1988),
  tolerances stated in each test file header;
- internal consistency (the noncentral integral against the incomplete-beta
  central t on a shared grid; convergence to the normal approximation);
- property tests: solve-then-plug-back round trips, monotonicity, power at
  the null equals alpha, equal allocation optimality.

Every new design must ship with its own reference table before it appears
in the UI.

## Roadmap

1. **(done)** Registry + generic inverter + two-sample t-test end to
   end, with power curve and audit panel.
2. **(done)** Tier 1 designs: paired t, two proportions (with
   continuity correction), correlation, one-way ANOVA; design picker
   UI. Regression R²-increment (Cohen's f², noncentral F, matches
   pwr::pwr.f2.test) landed later. Still to come in this tier:
   one-sample variants, multi-arm allocation.
2b. **(done)** Time-to-event (Schoenfeld events → N through exponential
   survival with uniform accrual and follow-up; no dropout model yet)
   and cluster randomized continuous (design effect, cluster-level df,
   with the ICC ceiling surfaced when solving for cluster size).
3. **(done)** Simulation tier, native TypeScript: crossover 2×2
   (analytic engine anchored to the t engine exactly; subject-level
   simulation with a period effect the analysis must remove) and
   stepped wedge (Hussey & Hughes 2007 closed form, proven equal to
   explicit GLS to 1e-9; simulation runs the actual GLS with a secular
   time trend baked in). "Verify by simulation" panel on every design
   with a simulate() method, seeded and reproducible.
4. **(done)** Non-inferiority margins for rates (Blackwelder) and
   means (shifted-null noncentral t, anchored by exact agreement with
   the one-sided t engine at Δ = 0); equivalence (TOST) via an exact
   joint noncentral t probability rather than the usual sum-minus-one
   approximation; exponential dropout for time-to-event. Equivalence
   (TOST) for rates and cluster randomized with binary outcomes
   (design effect on the two-proportions engine, cluster-level df)
   landed later. Still to come: unequal cluster sizes.
5. **(mostly done)** Shareable parameter URLs: the address bar always
   encodes the full calculation, with a copy-link button; decoding is
   defensive (unknown designs/params ignored, values clamped).
   Sensitivity map: power as banded color over any two parameters
   (designs nominate their fragility axis — ICC, dropout), white
   contour at the target, hover to read, click to adopt a point.
   Report export: "Print report" swaps the app for a one-page print
   view (parameters, result, power curve, protocol-ready methods
   paragraph, formula, citation, reproducing URL) — print to PDF from
   the browser dialog; "Copy methods text" puts the paragraph on the
   clipboard. Every design carries a citable source, shown in the
   audit panel and the report.
6. **(done)** Parameterization variants that ride on validated
   engines: two proportions by odds ratio + baseline rate (OR → p₂
   conversion, log-scale curve band, detectable OR solved above 1;
   Hsieh 1998 for the logistic-regression framing) and two-sample t
   by raw mean difference + SD (d = Δ/σ; detectable effect answers
   in outcome units). Designs may declare an equivalent regression
   analysis (`aka`), shown in the picker and title, plus a
   `methodsNote` sentence in the report's methods paragraph.
   Extended later with raw-units NI/equivalence for means (margin,
   true difference, and SD in outcome units, delegating to the
   standardized engines) and odds-ratio margins for NI/equivalence
   on rates — the latter are genuinely new engines (Wald test on the
   log-odds scale, the null a logistic-regression CI check actually
   tests; hand-derivable anchors in the test files) rather than
   conversions, because an OR margin is a different hypothesis than
   a rate-difference margin. The design picker is a dropdown grouped
   by outcome family (`designFamilies` in designs/index.ts).

## Commands

```
npm run dev      # dev server
npm test         # validation + property tests
npm run build    # typecheck + production build
```
