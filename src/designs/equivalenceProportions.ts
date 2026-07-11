/**
 * Equivalence, two proportions (TOST, normal approximation).
 *
 * Show the true difference in rates lies strictly within (−δ, +δ):
 * reject BOTH one-sided nulls
 *   H0a: p2 − p1 ≤ −δ   and   H0b: p2 − p1 ≥ +δ
 * each at level α. With the standard error taken at the true rates,
 *   SE = √(p1(1−p1)/n1 + p2(1−p2)/n2),   Δ = p2 − p1,
 *   power = Φ((δ − Δ)/SE − z[1−α]) + Φ((δ + Δ)/SE − z[1−α]) − 1
 * clamped at zero — the same sum-minus-one shape as TOST for means,
 * but on the normal scale because the variance is a function of the
 * rates rather than estimated from residuals. Below a minimum n the
 * 100(1−2α)% CI cannot fit inside (−δ, δ) and power is exactly zero.
 * Validation cases in equivalenceProportions.test.ts (hand-derivable:
 * p1 = p2 = 0.9, δ = 0.05, α = 0.05, 80% power → 617 per group).
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";

export function equivalenceProportionsPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  if (n1 < 1 || n2 < 1) return 0;
  const se = Math.sqrt(
    (v.p1 * (1 - v.p1)) / n1 + (v.p2 * (1 - v.p2)) / n2,
  );
  const z = normQuantile(1 - v.alpha);
  const delta = v.p2 - v.p1;
  const p =
    normCdf((v.margin - delta) / se - z) +
    normCdf((v.margin + delta) / se - z) -
    1;
  return Math.max(0, p);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

export const equivalenceProportions: Design = {
  id: "equivalence-proportions",
  name: "Equivalence (rates)",
  summary:
    "Show two success rates are the same, within a margin: the true difference must be inside (−δ, +δ), demonstrated by two one-sided tests (TOST). As with equivalence for means, you defend both flanks — expect roughly the sample size of the one-sided non-inferiority design times whatever the second flank costs — and below a minimum n equivalence cannot be declared even for truly identical treatments.",
  params: [
    {
      id: "n1",
      label: "n per group (group 1)",
      hint: "Sample size of the first group",
      min: 10,
      max: 2000,
      step: 5,
      default: 400,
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
      id: "p1",
      label: "Success rate, group 1 (p₁)",
      hint: "Proportion with the favourable outcome",
      min: 0.05,
      max: 0.99,
      step: 0.01,
      default: 0.9,
      format: pct,
    },
    {
      id: "p2",
      label: "True success rate, group 2 (p₂)",
      hint: "Usually assumed equal to group 1",
      min: 0.05,
      max: 0.99,
      step: 0.01,
      default: 0.9,
      format: pct,
    },
    {
      id: "margin",
      label: "Equivalence margin (δ)",
      hint: "The true rate difference must lie within ±δ",
      min: 0.01,
      max: 0.3,
      step: 0.005,
      default: 0.05,
      solveMin: 0.001,
      solveMax: 0.5,
      format: (x) => x.toFixed(3),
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
  power: equivalenceProportionsPower,
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "Reject both H0a: p2 − p1 ≤ −δ and H0b: p2 − p1 ≥ +δ at level α;  " +
    "SE = √(p1(1−p1)/n1 + p2(1−p2)/n2);  Δ = p2 − p1;  " +
    "power = max(0, Φ((δ − Δ)/SE − z[1−α]) + Φ((δ + Δ)/SE − z[1−α]) − 1).",
  citation:
    "Chow SC, Shao J, Wang H (2008), Sample Size Calculations in Clinical Research, 2nd ed., ch. 4; Schuirmann DJ (1987), J Pharmacokinet Biopharm 15:657–680.",
};
