/**
 * Two independent proportions, effect specified as an odds ratio.
 *
 * A reparameterization of the two-proportions design for users who
 * think in odds ratios — the natural scale when the analysis will be
 * a logistic regression. You give the control (baseline) event rate
 * p1 and the odds ratio; the implied intervention rate is
 *   odds2 = OR · p1/(1 − p1),   p2 = odds2 / (1 + odds2)
 * and power comes from the same Fleiss pooled/unpooled z machinery as
 * the two-proportions design (twoProportions.ts) — there is no
 * separate engine to validate. The z test of the rate difference is
 * asymptotically the Wald test of a binary exposure in a logistic
 * model, which is why sizing logistic regressions this way is the
 * standard approach (Hsieh, Bloch & Larsen 1998).
 *
 * Power is minimized at OR = 1 and rises on both sides, so "solve for
 * the detectable OR" is done on the OR > 1 side by convention; a
 * protective effect of the same strength is the reciprocal.
 * Validation cases in twoProportionsOR.test.ts.
 */

import type { Design, ParamValues } from "../lib/design";
import { twoProportionsPower } from "./twoProportions";

/** Intervention rate implied by a baseline rate and an odds ratio. */
export function orToP2(p1: number, or: number): number {
  const odds2 = (or * p1) / (1 - p1);
  return odds2 / (1 + odds2);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
const fmt2 = (x: number) => x.toFixed(2);

export const twoProportionsOR: Design = {
  id: "two-proportions-or",
  name: "Two proportions (odds ratio)",
  aka: "≈ logistic regression",
  summary:
    "The two-proportions test with the effect stated as an odds ratio against a baseline event rate — the natural inputs when the analysis will be a logistic regression with a binary exposure. Power depends strongly on the baseline rate, not just the OR: the same odds ratio is much easier to detect at 50% baseline than at 5%. Solving for the detectable OR searches above 1; a protective effect of equal strength is the reciprocal.",
  methodsNote:
    "This is asymptotically the same test as the Wald test of a binary exposure in a logistic regression model (Hsieh et al. 1998).",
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
      format: fmt2,
    },
    {
      id: "p1",
      label: "Baseline event rate (p₁)",
      hint: "Power depends strongly on this guess — map it in the sensitivity panel",
      min: 0.01,
      max: 0.99,
      step: 0.01,
      default: 0.2,
      format: pct,
    },
    {
      id: "or",
      label: "Odds ratio (OR)",
      hint: "Odds of the event under intervention, relative to control",
      min: 0.1,
      max: 10,
      step: 0.05,
      default: 2,
      solveMin: 1.001,
      solveMax: 100,
      format: fmt2,
      symbol: "OR",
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
  solvables: ["n1", "or"],
  sampleParam: "n1",
  effectParam: "or",
  sensitivityParam: "p1",
  power(v: ParamValues): number {
    return twoProportionsPower({ ...v, p2: orToP2(v.p1, v.or) });
  },
  effectVariants(v) {
    // ±25% on the log-odds scale, so the band is symmetric in the
    // metric the effect is stated in (OR^0.75, OR, OR^1.25).
    return [0.75, 1, 1.25].map((m) => {
      const or = Math.pow(v.or, m);
      return {
        label: `OR = ${or.toFixed(2)}`,
        main: m === 1,
        values: { ...v, or },
      };
    });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "odds2 = OR·p1/(1−p1);  p2 = odds2/(1+odds2);  then the two-proportions z test: " +
    "SE0 = √(p̄(1−p̄)(1/n1+1/n2)) with p̄ the pooled rate;  SE1 = √(p1(1−p1)/n1 + p2(1−p2)/n2);  " +
    "power = Φ((|p2−p1| − z[1−α/2]·SE0)/SE1) + Φ((−|p2−p1| − z[1−α/2]·SE0)/SE1).",
  citation:
    "Fleiss JL, Levin B, Paik MC (2003), Statistical Methods for Rates and Proportions, 3rd ed., ch. 4; " +
    "Hsieh FY, Bloch DA, Larsen MD (1998), A simple method of sample size calculation for linear and logistic regression, Stat Med 17:1623–1634.",
};
