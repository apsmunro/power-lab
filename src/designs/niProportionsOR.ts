/**
 * Non-inferiority, two proportions, margin stated as an odds ratio.
 *
 * The outcome is a SUCCESS rate and the margin is on the odds-ratio
 * scale, matching an analysis that will report a logistic-regression
 * odds ratio with its confidence interval:
 *   H0: OR ≤ M   vs   H1: OR > M,   M < 1 the largest acceptable
 * odds deficit, OR = odds(intervention)/odds(control) the true odds
 * ratio. This is a genuinely different null from the rate-difference
 * design (niProportions.ts) — an OR margin traces a different curve
 * through (p1, p2) space than a difference margin — so it gets its
 * own engine rather than a conversion: the Wald test on the log-odds
 * scale, with the standard error at the true rates
 *   SE = √(1/(n1·p1·q1) + 1/(n2·p2·q2)),   qi = 1 − pi,
 *   power = Φ((ln OR − ln M)/SE − z[1−α]),
 * where p2 is implied by the control rate and the true OR. Power is
 * usually computed at OR = 1 (truly identical treatments).
 * Hand-derivable anchor in niProportionsOR.test.ts: p1 = 0.6,
 * OR = 1, M = 0.7, α = 0.025, 80% power → 515 per group.
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";
import { orToP2 } from "./twoProportionsOR";

export function niProportionsORPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  if (n1 < 1 || n2 < 1) return 0;
  const p1 = v.p1;
  const p2 = orToP2(p1, v.or);
  const se = Math.sqrt(
    1 / (n1 * p1 * (1 - p1)) + 1 / (n2 * p2 * (1 - p2)),
  );
  const z = normQuantile(1 - v.alpha);
  return normCdf((Math.log(v.or) - Math.log(v.margin)) / se - z);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
const fmt2 = (x: number) => x.toFixed(2);

export const niProportionsOR: Design = {
  id: "ni-proportions-or",
  name: "Non-inferiority (odds ratio)",
  aka: "≈ logistic regression",
  summary:
    "Non-inferiority for a binary outcome with the margin stated as an odds ratio — the right design when the analysis will report a logistic-regression OR with its confidence interval. The margin M < 1 is the largest acceptable odds deficit; the lower CI bound for the OR must clear it. This tests a different null than a rate-difference margin, so pick the scale your protocol actually states. Power depends strongly on the control rate, and is usually computed assuming the treatments are truly identical (OR = 1).",
  methodsNote:
    "The corresponding analysis is the Wald confidence interval for the exposure odds ratio from a logistic regression: the lower bound of the two-sided 100(1−2α)% CI must lie above the margin M.",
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
      format: fmt2,
    },
    {
      id: "p1",
      label: "Control success rate (p₁)",
      hint: "Power depends strongly on this guess — map it in the sensitivity panel",
      min: 0.05,
      max: 0.95,
      step: 0.01,
      default: 0.75,
      format: pct,
    },
    {
      id: "or",
      label: "True odds ratio (OR)",
      hint: "Intervention odds relative to control; 1 assumes truly identical",
      min: 0.5,
      max: 2,
      step: 0.01,
      default: 1,
      format: fmt2,
      symbol: "OR",
    },
    {
      id: "margin",
      label: "Non-inferiority margin (M, odds ratio)",
      hint: "Largest acceptable odds deficit; the true OR must exceed M",
      min: 0.3,
      max: 0.95,
      step: 0.01,
      default: 0.7,
      solveMin: 0.01,
      solveMax: 0.999,
      format: fmt2,
      symbol: "M",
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
  sensitivityParam: "p1",
  power: niProportionsORPower,
  effectVariants(v) {
    // ±25% on the log scale: M^1.25 is a more generous margin
    // (further below 1), M^0.75 a stricter one.
    return [0.75, 1, 1.25].map((m) => {
      const margin = Math.pow(v.margin, m);
      return {
        label: `M = ${margin.toFixed(2)}`,
        main: m === 1,
        values: { ...v, margin },
      };
    });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    return `${n1} + ${n2} = ${n1 + n2} participants`;
  },
  formula:
    "H0: OR ≤ M (one-sided);  true p2 implied by p1 and OR: odds2 = OR·p1/(1−p1), p2 = odds2/(1+odds2);  " +
    "SE = √(1/(n1·p1·(1−p1)) + 1/(n2·p2·(1−p2)));  power = Φ((ln OR − ln M)/SE − z[1−α]).",
  citation:
    "Chow SC, Shao J, Wang H (2008), Sample Size Calculations in Clinical Research, 2nd ed., §4.6 (odds ratio tests); Wald SE for log odds ratios per Woolf (1955).",
};
