/**
 * Non-inferiority, two proportions (Blackwelder-style shifted null).
 *
 * The outcome is a SUCCESS rate (favourable outcome), and the question
 * is whether the intervention's success rate is not worse than the
 * control's by more than the margin δ:
 *   H0: p2 − p1 ≤ −δ   vs   H1: p2 − p1 > −δ
 * Inherently one-sided; α = 0.025 is the regulatory convention.
 * Normal approximation with the SE at the true rates:
 *   power = Φ((p2 − p1 + δ)/SE − z[1−α]),
 *   SE = √(p1(1−p1)/n1 + p2(1−p2)/n2)
 * Powering usually assumes the treatments are truly identical
 * (p2 = p1); a true difference either way moves power a lot, which is
 * why the true intervention rate is its own input here.
 * Validation cases in niProportions.test.ts (hand-derivable:
 * p1 = p2 = 0.9, δ = 0.05, α = 0.025, 80% power → 565 per group).
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";

export function niProportionsPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  if (n1 < 1 || n2 < 1) return 0;
  const se = Math.sqrt(
    (v.p1 * (1 - v.p1)) / n1 + (v.p2 * (1 - v.p2)) / n2,
  );
  const z = normQuantile(1 - v.alpha);
  return normCdf((v.p2 - v.p1 + v.margin) / se - z);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

export const niProportions: Design = {
  id: "ni-proportions",
  name: "Non-inferiority (rates)",
  summary:
    "Show the intervention's success rate is not worse than control's by more than a margin δ — the design for 'just as good, but cheaper/safer/simpler' questions. The test is one-sided by construction. Power is usually computed assuming the treatments are truly identical; if you suspect the intervention is genuinely slightly worse, say so in the true-rate input and watch the sample size grow.",
  params: [
    {
      id: "n1",
      label: "n per group (control)",
      hint: "Sample size of the control group",
      min: 10,
      max: 2000,
      step: 5,
      default: 200,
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
      label: "Control success rate (p₁)",
      hint: "Proportion with the favourable outcome on control",
      min: 0.05,
      max: 0.99,
      step: 0.01,
      default: 0.9,
      format: pct,
    },
    {
      id: "p2",
      label: "True intervention success rate (p₂)",
      hint: "Usually assumed equal to control",
      min: 0.05,
      max: 0.99,
      step: 0.01,
      default: 0.9,
      format: pct,
    },
    {
      id: "margin",
      label: "Non-inferiority margin (δ)",
      hint: "Largest acceptable drop in success rate",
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
  power: niProportionsPower,
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "H0: p2 − p1 ≤ −δ (one-sided);  SE = √(p1(1−p1)/n1 + p2(1−p2)/n2);  " +
    "power = Φ((p2 − p1 + δ)/SE − z[1−α]).",
  citation:
    "Blackwelder WC (1982), 'Proving the null hypothesis' in clinical trials, Controlled Clinical Trials 3:345–353.",
};
