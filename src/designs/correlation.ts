/**
 * Pearson correlation: test of H0: ρ = 0.
 *
 * Same method as R's pwr::pwr.r.test: the critical correlation r_c is
 * taken from the exact null t distribution (t = r·√(n−2)/√(1−r²)),
 * then power is computed on Fisher's z scale with the small-sample
 * bias correction r/(2(n−1)):
 *   z(r) = atanh(r) + r/(2(n−1)),   SD ≈ 1/√(n−3)
 *   power = Φ((z(r) − atanh(r_c))·√(n−3)) + Φ((−atanh(r_c) − z(r))·√(n−3))
 * Validation cases in correlation.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { tQuantile } from "../lib/distributions";

export function correlationPower(v: ParamValues): number {
  const n = v.n;
  const r = v.r;
  const alpha = v.alpha;
  const tails = v.tails;
  if (n < 4) return 0;
  const df = n - 2;
  const tc = tQuantile(tails === 2 ? 1 - alpha / 2 : 1 - alpha, df);
  const rc = Math.sqrt((tc * tc) / (tc * tc + df));
  const zr = Math.atanh(r) + r / (2 * (n - 1));
  const zrc = Math.atanh(rc);
  const s = Math.sqrt(n - 3);
  const upper = normCdf((zr - zrc) * s);
  if (tails === 1) return upper;
  return upper + normCdf((-zrc - zr) * s);
}

export const correlation: Design = {
  id: "correlation",
  name: "Correlation",
  summary:
    "Detect a nonzero Pearson correlation between two continuous variables. The effect size is the correlation itself; remember that the r you power for should be the smallest value that would still matter, not the one you hope to find.",
  params: [
    {
      id: "n",
      label: "Sample size (n)",
      hint: "Number of paired observations",
      min: 5,
      max: 1000,
      step: 1,
      default: 50,
      integer: true,
      solveMin: 5,
      solveMax: 1000000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "r",
      label: "Correlation (r)",
      hint: "Population correlation under the alternative",
      min: 0.05,
      max: 0.95,
      step: 0.01,
      default: 0.3,
      solveMin: 0.001,
      solveMax: 0.99,
      format: (x) => x.toFixed(2),
      symbol: "r",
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
  solvables: ["n", "r"],
  sampleParam: "n",
  effectParam: "r",
  power: correlationPower,
  effectVariants(v) {
    return [0.75, 1, 1.25].map((m) => {
      const r = Math.min(0.99, v.r * m);
      return { label: `r = ${r.toFixed(2)}`, main: m === 1, values: { ...v, r } };
    });
  },
  describeN(v) {
    return `${Math.ceil(v.n)} paired observations`;
  },
  formula:
    "r_c = critical correlation from t[1−α/2, n−2];  z(r) = atanh(r) + r/(2(n−1));  " +
    "power = Φ((z(r) − atanh(r_c))·√(n−3)) + Φ((−atanh(r_c) − z(r))·√(n−3)).",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed., ch. 3. Matches R pwr::pwr.r.test.",
};
