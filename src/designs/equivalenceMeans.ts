/**
 * Equivalence, two means (TOST — two one-sided tests).
 *
 * Show the true difference lies strictly within (−δ, +δ): reject BOTH
 *   H0a: Δ ≤ −δ   (with T_lower = (D̂ + δ)/SE > t[1−α, df])
 *   H0b: Δ ≥ +δ   (with T_upper = (D̂ − δ)/SE < −t[1−α, df])
 * Everything in SD units. The two statistics share the same estimated
 * SE, so power is the exact joint probability (see
 * noncentralTJointProb in lib/distributions.ts) with
 *   df = n1 + n2 − 2,   k = √(n1·n2/(n1+n2)),
 *   d1 = (Δ + δ)·k,     d2 = (Δ − δ)·k.
 * The familiar Φ(...) + Φ(...) − 1 approximation is the large-df
 * limit; the exact form also captures a TOST quirk: below a minimum n
 * the confidence interval can never fit inside (−δ, δ), so power is
 * effectively zero no matter the truth.
 */

import type { Design, ParamValues } from "../lib/design";
import { tQuantile, noncentralTJointProb } from "../lib/distributions";

export function equivalenceMeansPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  const df = n1 + n2 - 2;
  if (df < 1 || n1 < 1 || n2 < 1) return 0;
  const k = Math.sqrt((n1 * n2) / (n1 + n2));
  const c = tQuantile(1 - v.alpha, df);
  return noncentralTJointProb(c, df, (v.diff + v.margin) * k, (v.diff - v.margin) * k);
}

export const equivalenceMeans: Design = {
  id: "equivalence-means",
  name: "Equivalence (means)",
  summary:
    "Show two treatments are the same, within a margin: the true difference must be inside (−δ, +δ), demonstrated by two one-sided tests (TOST). Equivalence is strictly harder than non-inferiority — you defend both flanks — and below a minimum sample size it is impossible to declare no matter how identical the treatments truly are.",
  params: [
    {
      id: "n1",
      label: "n per group (group 1)",
      hint: "Sample size of the first group",
      min: 5,
      max: 1000,
      step: 5,
      default: 100,
      integer: true,
      solveMin: 3,
      solveMax: 2000000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "ratio",
      label: "Allocation ratio (n₂ / n₁)",
      hint: "1 means equal groups",
      min: 0.25,
      max: 4,
      step: 0.05,
      default: 1,
      format: (x) => x.toFixed(2),
    },
    {
      id: "diff",
      label: "True difference (SD units)",
      hint: "0 assumes truly identical treatments",
      min: -0.5,
      max: 0.5,
      step: 0.01,
      default: 0,
      format: (x) => x.toFixed(2),
    },
    {
      id: "margin",
      label: "Equivalence margin δ (SD units)",
      hint: "The true difference must lie within ±δ",
      min: 0.05,
      max: 1,
      step: 0.01,
      default: 0.3,
      solveMin: 0.001,
      solveMax: 3,
      format: (x) => x.toFixed(2),
      symbol: "δ",
    },
    {
      id: "alpha",
      label: "Significance level α (per one-sided test)",
      hint: "0.05 matches the 90% CI convention",
      min: 0.005,
      max: 0.1,
      step: 0.0025,
      default: 0.05,
      format: (x) => x.toFixed(4),
    },
  ],
  solvables: ["n1", "margin"],
  sampleParam: "n1",
  effectParam: "margin",
  power: equivalenceMeansPower,
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "Reject both H0a: Δ ≤ −δ and H0b: Δ ≥ +δ at level α;  df = n1 + n2 − 2;  " +
    "k = √(n1·n2/(n1+n2));  power = P(T_lower > t[1−α, df] AND T_upper < −t[1−α, df]) " +
    "computed exactly as a joint noncentral t probability with shifts (Δ ± δ)·k.",
  citation:
    "Schuirmann DJ (1987), A comparison of the two one-sided tests procedure, J Pharmacokinet Biopharm 15:657–680.",
};
