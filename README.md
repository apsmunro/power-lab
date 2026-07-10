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

Two engine tiers are planned:

- **Tier 1 — analytic, TypeScript** (this repo, live sliders): designs with
  closed forms via noncentral t/F/chi-square — t-tests, proportions,
  correlation, ANOVA, regression, survival via Schoenfeld, cluster
  randomized via design effect.
- **Tier 2 — simulation, webR** (later phase): crossover with carryover,
  stepped-wedge, and other designs with nuisance structure; a compute
  button rather than a slider.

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
   UI. Still to come in this tier: regression R²-increment, one-sample
   variants, multi-arm allocation.
2b. **(done)** Time-to-event (Schoenfeld events → N through exponential
   survival with uniform accrual and follow-up; no dropout model yet)
   and cluster randomized continuous (design effect, cluster-level df,
   with the ICC ceiling surfaced when solving for cluster size).
3. webR Tier 2: simulation designs (crossover, cluster with ICC
   uncertainty, stepped-wedge) with progress and caching.
4. **(done)** Non-inferiority margins for rates (Blackwelder) and
   means (shifted-null noncentral t, anchored by exact agreement with
   the one-sided t engine at Δ = 0); equivalence (TOST) via an exact
   joint noncentral t probability rather than the usual sum-minus-one
   approximation; exponential dropout for time-to-event. Still to
   come: cluster designs with binary outcomes and unequal cluster
   sizes.
5. **(mostly done)** Shareable parameter URLs: the address bar always
   encodes the full calculation, with a copy-link button; decoding is
   defensive (unknown designs/params ignored, values clamped).
   Sensitivity map: power as banded color over any two parameters
   (designs nominate their fragility axis — ICC, dropout), white
   contour at the target, hover to read, click to adopt a point.
   Remaining: PDF report export.

## Commands

```
npm run dev      # dev server
npm test         # validation + property tests
npm run build    # typecheck + production build
```
