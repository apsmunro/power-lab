/**
 * Equivalence, two means (TOST), stated in raw outcome units.
 *
 * A reparameterization of the equivalence means design for margins
 * stated the way protocols state them: "within ±0.4 percentage points
 * of HbA1c", with the outcome's SD as its own input. True difference
 * Δ, margin m, and σ are all in outcome units; the engine is the
 * standardized design's exact joint noncentral t TOST
 * (equivalenceMeans.ts) with diff = Δ/σ and margin = m/σ — there is
 * no separate engine to validate. The TOST minimum-n quirk carries
 * over: below a minimum sample size the CI can never fit inside
 * (−m, m), so power is effectively zero no matter the truth.
 * Validation cases in equivalenceMeansRaw.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { equivalenceMeansPower } from "./equivalenceMeans";

const fmt2 = (x: number) => x.toFixed(2);

export const equivalenceMeansRaw: Design = {
  id: "equivalence-means-raw",
  name: "Equivalence (means ± SD)",
  aka: "≈ linear regression",
  summary:
    "The equivalence (TOST) means design with everything in the outcome's own units: the margin the true difference must stay within, the true difference you expect, and the outcome's standard deviation. Only the ratios m/σ and Δ/σ enter the calculation. You defend both flanks, so expect a larger trial than non-inferiority with the same margin — and below a minimum n equivalence cannot be declared at all.",
  methodsNote:
    "The corresponding analysis is the standard two-one-sided-tests check on the group coefficient of a linear regression: the two-sided 100(1−2α)% CI must lie entirely inside (−m, +m).",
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
      format: fmt2,
    },
    {
      id: "diff",
      label: "True difference in means (Δ)",
      hint: "In outcome units; 0 assumes truly identical treatments",
      min: -10,
      max: 10,
      step: 0.1,
      default: 0,
      format: fmt2,
    },
    {
      id: "margin",
      label: "Equivalence margin (m)",
      hint: "The true difference must lie within ±m, in outcome units",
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
  sensitivityParam: "sd",
  power(v: ParamValues): number {
    return equivalenceMeansPower({
      ...v,
      diff: v.diff / v.sd,
      margin: v.margin / v.sd,
    });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "Reject both H0a: Δ ≤ −m and H0b: Δ ≥ +m at level α, all in outcome units;  " +
    "standardize by σ:  df = n1 + n2 − 2;  k = √(n1·n2/(n1+n2));  " +
    "power = P(T_lower > t[1−α, df] AND T_upper < −t[1−α, df]) computed exactly as a " +
    "joint noncentral t probability with shifts ((Δ ± m)/σ)·k.",
  citation:
    "Schuirmann DJ (1987), A comparison of the two one-sided tests procedure, J Pharmacokinet Biopharm 15:657–680.",
};
