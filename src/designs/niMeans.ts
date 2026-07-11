/**
 * Non-inferiority, two means (shifted-null one-sided t-test).
 *
 * Everything is in SD units. With true difference Δ (intervention −
 * control, positive favouring the intervention) and margin δ:
 *   H0: Δ ≤ −δ   vs   H1: Δ > −δ
 * The test statistic shifts the observed difference by δ, so under
 * the truth it is noncentral t with
 *   df  = n1 + n2 − 2
 *   ncp = (Δ + δ)·√(n1·n2/(n1 + n2))
 *   power = P(T > t[1−α, df])
 * When Δ = 0 this is identical to a one-sided superiority t-test with
 * effect size d = δ — the anchor test in niMeans.test.ts exploits
 * exactly that.
 */

import type { Design, ParamValues } from "../lib/design";
import { tQuantile, noncentralTSF } from "../lib/distributions";

export function niMeansPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  const df = n1 + n2 - 2;
  if (df < 1 || n1 < 1 || n2 < 1) return 0;
  const ncp = (v.diff + v.margin) * Math.sqrt((n1 * n2) / (n1 + n2));
  const c = tQuantile(1 - v.alpha, df);
  return noncentralTSF(c, df, ncp);
}

export const niMeans: Design = {
  id: "ni-means",
  name: "Non-inferiority (means)",
  summary:
    "Show the intervention's mean outcome is not worse than control's by more than a margin δ, with everything expressed in standard-deviation units. One-sided by construction. Power is usually computed assuming the treatments are truly identical (true difference 0); a genuinely slightly-worse intervention needs far more participants.",
  params: [
    {
      id: "n1",
      label: "n per group (control)",
      hint: "Sample size of the control group",
      min: 5,
      max: 1000,
      step: 5,
      default: 100,
      integer: true,
      solveMin: 2,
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
      hint: "Intervention − control; 0 assumes truly identical",
      min: -0.5,
      max: 0.5,
      step: 0.01,
      default: 0,
      format: (x) => x.toFixed(2),
    },
    {
      id: "margin",
      label: "Non-inferiority margin δ (SD units)",
      hint: "Largest acceptable deficit",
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
      label: "Significance level α (one-sided)",
      hint: "0.025 is the regulatory convention",
      min: 0.005,
      max: 0.1,
      step: 0.0025,
      default: 0.025,
      format: (x) => x.toFixed(4),
    },
  ],
  solvables: ["n1", "margin"],
  sampleParam: "n1",
  effectParam: "margin",
  power: niMeansPower,
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "H0: Δ ≤ −δ (one-sided);  df = n1 + n2 − 2;  ncp = (Δ + δ)·√(n1·n2/(n1+n2));  " +
    "power = P(T > t[1−α, df]) with T ~ noncentral t(df, ncp).",
  citation:
    "Julious SA (2004), Sample sizes for clinical trials with normal data, Statistics in Medicine 23:1921–1986.",
};
