/**
 * Two independent proportions (chi-square / z test for a difference
 * in event rates).
 *
 * Normal approximation with the standard error pooled under the null
 * and unpooled under the alternative (Fleiss, Levin & Paik,
 * "Statistical Methods for Rates and Proportions"):
 *   p̄   = (n1·p1 + n2·p2) / (n1 + n2)
 *   SE0 = √(p̄(1−p̄)(1/n1 + 1/n2))          — under H0
 *   SE1 = √(p1(1−p1)/n1 + p2(1−p2)/n2)     — under H1
 *   power = Φ((|Δ| − z·SE0)/SE1) + Φ((−|Δ| − z·SE0)/SE1),  Δ = p2 − p1
 * The optional continuity correction shrinks |Δ| by (1/n1 + 1/n2)/2,
 * matching the corrected chi-square test the data will actually get.
 *
 * Effect sizes are specified directly as the two event rates — no
 * arcsine transformation — so the inputs read like a trial protocol.
 * Validation cases in twoProportions.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";

export function twoProportionsPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  const p1 = v.p1;
  const p2 = v.p2;
  const alpha = v.alpha;
  const tails = v.tails;
  if (n1 < 1 || n2 < 1) return 0;
  const invN = 1 / n1 + 1 / n2;
  let delta = Math.abs(p2 - p1);
  if (v.cc === 1) delta = Math.max(0, delta - invN / 2);
  const pbar = (n1 * p1 + n2 * p2) / (n1 + n2);
  const se0 = Math.sqrt(pbar * (1 - pbar) * invN);
  const se1 = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const z = normQuantile(tails === 2 ? 1 - alpha / 2 : 1 - alpha);
  const upper = normCdf((delta - z * se0) / se1);
  if (tails === 1) return upper;
  return upper + normCdf((-delta - z * se0) / se1);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

export const twoProportions: Design = {
  id: "two-proportions",
  name: "Two proportions",
  aka: "≈ logistic regression",
  methodsNote:
    "This is asymptotically the same test as the Wald test of a binary exposure in a logistic regression model (Hsieh et al. 1998).",
  summary:
    "Compare event rates between two independent groups — the workhorse for binary trial outcomes. You specify the two rates directly, as in a protocol: the control rate and the rate you expect (or hope) to see under the intervention.",
  params: [
    {
      id: "n1",
      label: "n per group (group 1)",
      hint: "Sample size of the control group",
      min: 2,
      max: 1000,
      step: 1,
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
      id: "p1",
      label: "Event rate, control (p₁)",
      hint: "Expected proportion with the event in group 1",
      min: 0.01,
      max: 0.99,
      step: 0.01,
      default: 0.2,
      format: pct,
    },
    {
      id: "p2",
      label: "Event rate, intervention (p₂)",
      hint: "Expected proportion with the event in group 2",
      min: 0.01,
      max: 0.99,
      step: 0.01,
      default: 0.35,
      format: pct,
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
    {
      id: "cc",
      label: "Continuity correction",
      hint: "Match a Yates-corrected chi-square analysis",
      min: 0,
      max: 1,
      step: 1,
      default: 0,
      choices: [
        { value: 0, label: "Off" },
        { value: 1, label: "On" },
      ],
    },
  ],
  solvables: ["n1"],
  sampleParam: "n1",
  effectParam: "p2",
  power: twoProportionsPower,
  effectVariants(v) {
    // Scale the rate difference, not p2 itself.
    return [0.75, 1, 1.25].map((m) => {
      const p2 = Math.min(0.995, Math.max(0.005, v.p1 + (v.p2 - v.p1) * m));
      return {
        label: `Δ = ${(p2 - v.p1).toFixed(2)}`,
        main: m === 1,
        values: { ...v, p2 },
      };
    });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "Δ = p2 − p1 (continuity-corrected by −(1/n1+1/n2)/2 if enabled);  " +
    "SE0 = √(p̄(1−p̄)(1/n1+1/n2)) with p̄ the pooled rate;  SE1 = √(p1(1−p1)/n1 + p2(1−p2)/n2);  " +
    "power = Φ((|Δ| − z[1−α/2]·SE0)/SE1) + Φ((−|Δ| − z[1−α/2]·SE0)/SE1).",
  citation:
    "Fleiss JL, Levin B, Paik MC (2003), Statistical Methods for Rates and Proportions, 3rd ed., ch. 4.",
};
