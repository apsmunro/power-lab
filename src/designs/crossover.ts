/**
 * 2×2 crossover (AB/BA), continuous outcome.
 *
 * Each subject receives both treatments in randomized order and acts
 * as their own control. The standard analysis takes each subject's
 * period-1 − period-2 difference and runs a two-sample t-test between
 * the AB and BA sequence groups: subject effects cancel exactly, and
 * so does the period effect. What remains has
 *   df  = 2n − 2          (n subjects per sequence)
 *   ncp = d·√n / √(1 − ρ)
 * where d is the treatment effect in total-SD units and ρ the
 * within-subject correlation. Equivalently this is a parallel-group
 * t-test with inflated effect d·√2/√(1−ρ) — the tests exploit that
 * identity against the validated two-sample engine.
 *
 * Assumes no carryover: the washout must be long enough that the
 * first treatment is gone. Carryover cannot be rescued statistically
 * in a 2×2 design; it needs a longer washout or a different design.
 *
 * simulate() generates full subject-level data — including a period
 * effect of 0.25 SD, which the difference analysis must (and does)
 * remove — and runs the actual t-test.
 */

import type { Design, ParamValues } from "../lib/design";
import type { Rng } from "../lib/rng";
import { tQuantile, noncentralTSF } from "../lib/distributions";

export function crossoverPower(v: ParamValues): number {
  const n = v.n;
  const df = 2 * n - 2;
  if (df < 1) return 0;
  const ncp = (v.d * Math.sqrt(n)) / Math.sqrt(1 - v.rho);
  if (v.tails === 2) {
    const c = tQuantile(1 - v.alpha / 2, df);
    return noncentralTSF(c, df, ncp) + noncentralTSF(c, df, -ncp);
  }
  const c = tQuantile(1 - v.alpha, df);
  return noncentralTSF(c, df, ncp);
}

export const crossover: Design = {
  id: "crossover",
  name: "Crossover (2×2)",
  summary:
    "Each subject gets both treatments in randomized order (AB or BA) and serves as their own control, so the within-subject correlation ρ buys power: the higher it is, the fewer subjects you need than a parallel trial. Period effects are removed exactly by the difference-based analysis. The design's one unforgivable assumption is no carryover — the washout must actually wash out.",
  params: [
    {
      id: "n",
      label: "n per sequence",
      hint: "Subjects randomized to each order (AB, BA)",
      min: 3,
      max: 200,
      step: 1,
      default: 15,
      integer: true,
      solveMin: 3,
      solveMax: 100000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "d",
      label: "Treatment effect (SD units)",
      hint: "Difference between treatments, in total-SD units",
      min: 0.05,
      max: 2,
      step: 0.01,
      default: 0.5,
      solveMin: 0.001,
      solveMax: 5,
      format: (x) => x.toFixed(2),
      symbol: "d",
    },
    {
      id: "rho",
      label: "Within-subject correlation (ρ)",
      hint: "Correlation between a subject's two measurements",
      min: 0,
      max: 0.95,
      step: 0.01,
      default: 0.6,
      format: (x) => x.toFixed(2),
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
  solvables: ["n", "d"],
  sampleParam: "n",
  effectParam: "d",
  sensitivityParam: "rho",
  power: crossoverPower,
  describeN(v) {
    const n = Math.ceil(v.n);
    return `${n} + ${n} = ${2 * n} subjects (${4 * n} measurements)`;
  },
  formula:
    "Analysis: two-sample t-test on within-subject period differences between sequences. " +
    "df = 2n − 2;  ncp = d·√n/√(1 − ρ);  " +
    "power = P(T > t[1−α/2, df]) + P(T < −t[1−α/2, df]) with T ~ noncentral t(df, ncp).",
  citation:
    "Senn S (2002), Cross-over Trials in Clinical Research, 2nd ed.",
  simulate(v: ParamValues, rng: Rng): boolean {
    const n = Math.round(v.n);
    const sw = Math.sqrt(1 - v.rho); // within-subject SD (total SD = 1)
    const sb = Math.sqrt(v.rho); // between-subject SD
    const period = 0.25; // nuisance period effect the analysis must remove
    // Per-subject difference D = y_period1 − y_period2.
    const diff = (firstIsB: boolean) => {
      const u = sb * rng.normal();
      const y1 = u + (firstIsB ? v.d : 0) + sw * rng.normal();
      const y2 = u + period + (firstIsB ? 0 : v.d) + sw * rng.normal();
      return y1 - y2;
    };
    let s1 = 0;
    let q1 = 0;
    let s2 = 0;
    let q2 = 0;
    for (let i = 0; i < n; i++) {
      const dAB = diff(false);
      s1 += dAB;
      q1 += dAB * dAB;
      const dBA = diff(true);
      s2 += dBA;
      q2 += dBA * dBA;
    }
    const m1 = s1 / n;
    const m2 = s2 / n;
    const df = 2 * n - 2;
    const pooled = (q1 - n * m1 * m1 + (q2 - n * m2 * m2)) / df;
    const t = (m2 - m1) / Math.sqrt((pooled * 2) / n);
    if (v.tails === 2) return Math.abs(t) > tQuantile(1 - v.alpha / 2, df);
    return t > tQuantile(1 - v.alpha, df);
  },
};
