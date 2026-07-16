/**
 * Non-inferiority, two means, stated in raw outcome units.
 *
 * A reparameterization of the non-inferiority means design for the
 * way protocols actually state margins: "not worse by more than
 * 10 mmHg", with the outcome's SD as its own input. The true
 * difference Δ, the margin m, and σ are all in outcome units; the
 * engine is the standardized design's shifted-null noncentral t
 * (niMeans.ts) with diff = Δ/σ and margin = m/σ — there is no
 * separate engine to validate. Solving for the detectable margin
 * answers in outcome units. The analysis this powers is the usual
 * confidence-interval check: the lower bound of the two-sided
 * 100(1−2α)% CI for the group difference (a linear-regression
 * coefficient) must clear −m.
 * Validation cases in niMeansRaw.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { niMeansPower } from "./niMeans";

const fmt2 = (x: number) => x.toFixed(2);

export const niMeansRaw: Design = {
  id: "ni-means-raw",
  name: "Non-inferiority (means ± SD)",
  aka: "≈ linear regression",
  summary:
    "The non-inferiority means design with everything in the outcome's own units: the largest acceptable deficit (margin), the true difference you expect, and the outcome's standard deviation — the quantities a protocol actually states. Only the ratios margin/σ and Δ/σ enter the calculation. One-sided by construction; power is usually computed assuming the treatments are truly identical.",
  methodsNote:
    "The corresponding analysis is the standard confidence-interval check on the group coefficient of a linear regression: the lower bound of the two-sided CI must lie above minus the margin.",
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
      format: fmt2,
    },
    {
      id: "diff",
      label: "True difference in means (Δ)",
      hint: "Intervention − control, in outcome units; 0 assumes truly identical",
      min: -10,
      max: 10,
      step: 0.1,
      default: 0,
      format: fmt2,
    },
    {
      id: "margin",
      label: "Non-inferiority margin (m)",
      hint: "Largest acceptable deficit, in outcome units",
      min: 0.5,
      max: 20,
      step: 0.1,
      default: 3,
      solveMin: 0.001,
      solveMax: 1000,
      format: fmt2,
      symbol: "m",
    },
    {
      id: "sd",
      label: "Standard deviation (σ)",
      hint: "Common SD of the outcome, in the same units as Δ and m",
      min: 0.1,
      max: 100,
      step: 0.1,
      default: 10,
      format: fmt2,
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
  sensitivityParam: "sd",
  power(v: ParamValues): number {
    return niMeansPower({ ...v, diff: v.diff / v.sd, margin: v.margin / v.sd });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "H0: Δ ≤ −m (one-sided), all in outcome units;  standardize by σ:  df = n1 + n2 − 2;  " +
    "ncp = ((Δ + m)/σ)·√(n1·n2/(n1+n2));  power = P(T > t[1−α, df]) with T ~ noncentral t(df, ncp).",
  citation:
    "Julious SA (2004), Sample sizes for clinical trials with normal data, Statistics in Medicine 23:1921–1986.",
};
