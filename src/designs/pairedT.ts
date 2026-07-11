/**
 * Paired t-test (two measurements per subject, or matched pairs).
 *
 * Analysis is a one-sample t-test on the within-pair differences, so
 * the effect size dz is the mean difference divided by the SD of the
 * differences (not the raw outcome SD — a common trap; dz already
 * bakes in the correlation between the paired measurements).
 *   df  = n − 1
 *   ncp = dz · sqrt(n)
 *
 * Reference implementation: R, pwr::pwr.t.test(type = "paired").
 * Validation cases in pairedT.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { tQuantile, noncentralTSF } from "../lib/distributions";

export function pairedTPower(v: ParamValues): number {
  const n = v.n;
  const dz = v.dz;
  const alpha = v.alpha;
  const tails = v.tails;
  const df = n - 1;
  if (df < 1) return 0;
  const ncp = dz * Math.sqrt(n);
  if (tails === 2) {
    const c = tQuantile(1 - alpha / 2, df);
    return noncentralTSF(c, df, ncp) + noncentralTSF(c, df, -ncp);
  }
  const c = tQuantile(1 - alpha, df);
  return noncentralTSF(c, df, ncp);
}

export const pairedT: Design = {
  id: "paired-t",
  name: "Paired t-test",
  summary:
    "Compare two measurements on the same subjects (before/after, or matched pairs). The effect size dz is the mean within-pair difference divided by the standard deviation of the differences — it already accounts for the correlation between the paired measurements.",
  params: [
    {
      id: "n",
      label: "Number of pairs",
      hint: "Subjects measured twice, or matched pairs",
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
      id: "dz",
      label: "Effect size (dz)",
      hint: "Mean difference ÷ SD of the differences",
      min: 0.05,
      max: 2,
      step: 0.01,
      default: 0.5,
      solveMin: 0.001,
      solveMax: 5,
      format: (x) => x.toFixed(2),
      symbol: "dz",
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
  solvables: ["n", "dz"],
  sampleParam: "n",
  effectParam: "dz",
  power: pairedTPower,
  describeN(v) {
    const n = Math.ceil(v.n);
    return `${n} pairs (${2 * n} measurements)`;
  },
  formula:
    "df = n − 1;  ncp = dz·√n;  " +
    "power = P(T > t[1−α/2, df]) + P(T < −t[1−α/2, df]) with T ~ noncentral t(df, ncp). " +
    "One-sided tests use t[1−α, df] and the first term only.",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed. Matches R pwr::pwr.t.test(type = \"paired\").",
};
