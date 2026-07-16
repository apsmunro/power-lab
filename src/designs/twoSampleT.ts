/**
 * Two-sample t-test (independent groups, equal variances).
 *
 * The alternative is a standardized mean difference d (Cohen's d).
 * With group sizes n1 and n2 = ratio · n1, the test statistic under
 * the alternative is noncentral t with
 *   df  = n1 + n2 − 2
 *   ncp = d · sqrt(n1·n2 / (n1 + n2))
 * Power is the probability that |T| exceeds the two-sided critical
 * value (or T exceeds the one-sided value).
 *
 * Reference implementation this must agree with: R, pwr::pwr.t.test /
 * pwr.t2n.test. Validation cases live in twoSampleT.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import type { Rng } from "../lib/rng";
import { tQuantile, noncentralTSF } from "../lib/distributions";

export function twoSampleTPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  const d = v.d;
  const alpha = v.alpha;
  const tails = v.tails; // 1 or 2
  const df = n1 + n2 - 2;
  if (df < 1 || n1 < 1 || n2 < 1) return 0;
  const ncp = d * Math.sqrt((n1 * n2) / (n1 + n2));
  if (tails === 2) {
    const c = tQuantile(1 - alpha / 2, df);
    // Reject when T > c or T < −c. The second term is the (tiny)
    // probability of rejecting on the wrong side; pwr includes it too.
    return noncentralTSF(c, df, ncp) + noncentralTSF(c, df, -ncp);
  }
  const c = tQuantile(1 - alpha, df);
  return noncentralTSF(c, df, ncp);
}

const fmt2 = (x: number) => x.toFixed(2);

export const twoSampleT: Design = {
  id: "two-sample-t",
  name: "Two-sample t-test",
  aka: "≈ linear regression",
  methodsNote:
    "This test is identical to the test of the group coefficient in a linear regression of the outcome on a single binary predictor.",
  summary:
    "Compare the means of two independent groups, assuming roughly equal variances. The effect size is Cohen's d: the difference in means divided by the common standard deviation. Unequal group sizes are handled through the allocation ratio.",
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
      id: "d",
      label: "Effect size (Cohen's d)",
      hint: "Difference in means, in standard-deviation units",
      min: 0.05,
      max: 2,
      step: 0.01,
      default: 0.5,
      solveMin: 0.001,
      solveMax: 5,
      format: fmt2,
      symbol: "d",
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
  solvables: ["n1", "d"],
  sampleParam: "n1",
  effectParam: "d",
  power: twoSampleTPower,
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "df = n1 + n2 − 2;  ncp = d·√(n1·n2/(n1+n2));  " +
    "power = P(T > t[1−α/2, df]) + P(T < −t[1−α/2, df]) with T ~ noncentral t(df, ncp). " +
    "One-sided tests use t[1−α, df] and the first term only.",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed. Matches R pwr::pwr.t.test / pwr.t2n.test.",
  simulate(v: ParamValues, rng: Rng): boolean {
    const n1 = Math.round(v.n1);
    const n2 = Math.round(v.ratio * v.n1);
    let s1 = 0;
    let q1 = 0;
    let s2 = 0;
    let q2 = 0;
    for (let i = 0; i < n1; i++) {
      const x = rng.normal();
      s1 += x;
      q1 += x * x;
    }
    for (let i = 0; i < n2; i++) {
      const x = v.d + rng.normal();
      s2 += x;
      q2 += x * x;
    }
    const m1 = s1 / n1;
    const m2 = s2 / n2;
    const df = n1 + n2 - 2;
    const pooled = (q1 - n1 * m1 * m1 + (q2 - n2 * m2 * m2)) / df;
    const t = (m2 - m1) / Math.sqrt(pooled * (1 / n1 + 1 / n2));
    if (v.tails === 2) return Math.abs(t) > tQuantile(1 - v.alpha / 2, df);
    return t > tQuantile(1 - v.alpha, df);
  },
};
