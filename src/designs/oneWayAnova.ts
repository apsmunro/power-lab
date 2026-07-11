/**
 * One-way ANOVA (k independent groups, equal sizes, global F test).
 *
 * The effect size is Cohen's f: the SD of the group means divided by
 * the within-group SD (f = d/2 when k = 2). With n per group:
 *   df1 = k − 1,   df2 = k(n − 1),   λ = k·n·f²
 *   power = P(F > F[1−α, df1, df2])  with F ~ noncentral F(df1, df2, λ)
 *
 * Reference implementation: R, pwr::pwr.anova.test. A strong internal
 * check lives in the tests: at k = 2 this must agree exactly with the
 * two-sided two-sample t-test (F = T²).
 */

import type { Design, ParamValues } from "../lib/design";
import { fQuantile, noncentralFSF } from "../lib/distributions";

export function oneWayAnovaPower(v: ParamValues): number {
  const k = Math.round(v.k);
  const n = v.n;
  const f = v.f;
  const alpha = v.alpha;
  const df1 = k - 1;
  const df2 = k * (n - 1);
  if (df1 < 1 || df2 < 1) return 0;
  const lambda = k * n * f * f;
  const c = fQuantile(1 - alpha, df1, df2);
  return noncentralFSF(c, df1, df2, lambda);
}

export const oneWayAnova: Design = {
  id: "one-way-anova",
  name: "One-way ANOVA",
  summary:
    "Detect any difference among the means of k independent groups with a global F test. The effect size is Cohen's f — the spread of the group means in within-group SD units. Benchmarks: 0.10 small, 0.25 medium, 0.40 large; f = d/2 when there are two groups.",
  params: [
    {
      id: "k",
      label: "Number of groups (k)",
      hint: "Independent arms being compared",
      min: 2,
      max: 10,
      step: 1,
      default: 4,
      integer: true,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "n",
      label: "n per group",
      hint: "Equal sample size in each group",
      min: 2,
      max: 500,
      step: 1,
      default: 20,
      integer: true,
      solveMin: 2,
      solveMax: 50000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "f",
      label: "Effect size (Cohen's f)",
      hint: "SD of group means ÷ within-group SD",
      min: 0.05,
      max: 1,
      step: 0.01,
      default: 0.25,
      solveMin: 0.001,
      solveMax: 2.5,
      format: (x) => x.toFixed(2),
      symbol: "f",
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
  ],
  solvables: ["n", "f"],
  sampleParam: "n",
  effectParam: "f",
  power: oneWayAnovaPower,
  describeN(v) {
    const k = Math.round(v.k);
    const n = Math.ceil(v.n);
    return `${k} groups × ${n} = ${k * n} participants`;
  },
  formula:
    "df1 = k − 1;  df2 = k(n − 1);  λ = k·n·f²;  " +
    "power = P(F > F[1−α, df1, df2]) with F ~ noncentral F(df1, df2, λ).",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed., ch. 8. Matches R pwr::pwr.anova.test.",
};
