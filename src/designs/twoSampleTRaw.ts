/**
 * Two-sample t-test, effect specified in raw outcome units.
 *
 * A reparameterization of the two-sample t design for users who think
 * in the outcome's own units: you give the difference in means Δ and
 * the common standard deviation σ, and the engine is the standardized
 * design's noncentral t with d = Δ/σ (twoSampleT.ts) — there is no
 * separate engine to validate. Solving for the detectable effect
 * answers in outcome units ("a 4 mmHg difference"), which is usually
 * what a protocol wants. The t test of the group difference is
 * identical to the test of the slope coefficient in a linear
 * regression of the outcome on a single binary predictor.
 * Validation cases in twoSampleTRaw.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import type { Rng } from "../lib/rng";
import { twoSampleT, twoSampleTPower } from "./twoSampleT";

const fmt2 = (x: number) => x.toFixed(2);

export const twoSampleTRaw: Design = {
  id: "two-sample-t-raw",
  name: "Two-sample t (means ± SD)",
  aka: "≈ linear regression",
  summary:
    "The two-sample t-test with the effect stated in the outcome's own units: an absolute difference in means and the common standard deviation, rather than Cohen's d. Use it when you know what a meaningful difference is on your scale — solving for the detectable effect then answers in those units. The units themselves are arbitrary (mmHg, points, kg): only the ratio Δ/σ enters the calculation.",
  methodsNote:
    "This test is identical to the test of the group coefficient in a linear regression of the outcome on a single binary predictor.",
  params: [
    {
      id: "n1",
      label: "n per group (group 1)",
      hint: "Sample size of the first group",
      min: 2,
      max: 500,
      step: 1,
      default: 30,
      integer: true,
      solveMin: 2,
      solveMax: 200000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "ratio",
      label: "Allocation ratio (n₂ / n₁)",
      hint: "1 means equal groups; 2 means group 2 is twice as large",
      min: 0.25,
      max: 4,
      step: 0.05,
      default: 1,
      format: fmt2,
    },
    {
      id: "delta",
      label: "Difference in means (Δ)",
      hint: "In outcome units — the raw difference you want to detect",
      min: 0.1,
      max: 50,
      step: 0.1,
      default: 5,
      solveMin: 0.0001,
      solveMax: 10000,
      format: fmt2,
      symbol: "Δ",
    },
    {
      id: "sd",
      label: "Standard deviation (σ)",
      hint: "Common SD of the outcome, in the same units as Δ",
      min: 0.1,
      max: 100,
      step: 0.1,
      default: 10,
      format: fmt2,
    },
    {
      id: "alpha",
      label: "Significance level α",
      hint: "Type I error rate",
      min: 0.005,
      max: 0.2,
      step: 0.005,
      default: 0.05,
      format: (x) => x.toFixed(3),
    },
    {
      id: "tails",
      label: "Test",
      min: 1,
      max: 2,
      step: 1,
      default: 2,
      choices: [
        { value: 2, label: "Two-sided" },
        { value: 1, label: "One-sided" },
      ],
    },
  ],
  solvables: ["n1", "delta"],
  sampleParam: "n1",
  effectParam: "delta",
  sensitivityParam: "sd",
  power(v: ParamValues): number {
    return twoSampleTPower({ ...v, d: v.delta / v.sd });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "d = Δ/σ;  df = n1 + n2 − 2;  ncp = d·√(n1·n2/(n1+n2));  " +
    "power = P(T > t[1−α/2, df]) + P(T < −t[1−α/2, df]) with T ~ noncentral t(df, ncp). " +
    "One-sided tests use t[1−α, df] and the first term only.",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed. Matches R pwr::pwr.t.test / pwr.t2n.test with d = Δ/σ.",
  simulate(v: ParamValues, rng: Rng): boolean {
    // The t statistic is scale-invariant, so simulating at d = Δ/σ is
    // exactly simulating in raw units.
    return twoSampleT.simulate!({ ...v, d: v.delta / v.sd }, rng);
  },
};
