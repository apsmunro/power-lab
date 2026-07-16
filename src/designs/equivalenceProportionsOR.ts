/**
 * Equivalence, two proportions (TOST), margin stated as an odds ratio.
 *
 * Show the true odds ratio lies strictly within (1/M, M): reject BOTH
 *   H0a: OR ≤ 1/M   and   H0b: OR ≥ M
 * each at level α, matching an analysis where the two-sided
 * 100(1−2α)% CI for a logistic-regression OR must sit inside
 * (1/M, M). Like the non-inferiority OR design this is a different
 * null from the rate-difference TOST (equivalenceProportions.ts), so
 * it gets its own engine: the Wald test on the log-odds scale with
 *   SE = √(1/(n1·p1·q1) + 1/(n2·p2·q2)),
 *   power = max(0, Φ((ln M − ln OR)/SE − z[1−α])
 *                + Φ((ln M + ln OR)/SE − z[1−α]) − 1)
 * — the same sum-minus-one TOST shape as the rate-difference version,
 * on the log-OR scale. Below a minimum n the CI cannot fit inside
 * (1/M, M) and power is exactly zero.
 * Hand-derivable anchor in equivalenceProportionsOR.test.ts:
 * p1 = 0.6, OR = 1, M = 1.5, α = 0.05, 80% power → 435 per group.
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";
import { orToP2 } from "./twoProportionsOR";

export function equivalenceProportionsORPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  if (n1 < 1 || n2 < 1) return 0;
  const p1 = v.p1;
  const p2 = orToP2(p1, v.or);
  const se = Math.sqrt(
    1 / (n1 * p1 * (1 - p1)) + 1 / (n2 * p2 * (1 - p2)),
  );
  const z = normQuantile(1 - v.alpha);
  const logOR = Math.log(v.or);
  const logM = Math.log(v.margin);
  const p =
    normCdf((logM - logOR) / se - z) + normCdf((logM + logOR) / se - z) - 1;
  return Math.max(0, p);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;
const fmt2 = (x: number) => x.toFixed(2);

export const equivalenceProportionsOR: Design = {
  id: "equivalence-proportions-or",
  name: "Equivalence (odds ratio)",
  aka: "≈ logistic regression",
  summary:
    "Equivalence for a binary outcome with the margin stated as an odds ratio: the true OR must lie inside (1/M, M), demonstrated by two one-sided tests on the log-odds scale — the design for showing a logistic-regression OR is compatible with 'no meaningful difference in either direction'. As with all TOST designs you defend both flanks, and below a minimum n equivalence cannot be declared even for truly identical treatments. Power depends strongly on the control rate.",
  methodsNote:
    "The corresponding analysis is the Wald confidence interval for the exposure odds ratio from a logistic regression: the two-sided 100(1−2α)% CI must lie entirely inside (1/M, M).",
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
      hint: "Usually assumed 1 (truly identical treatments)",
      min: 0.5,
      max: 2,
      step: 0.01,
      default: 1,
      format: fmt2,
      symbol: "OR",
    },
    {
      id: "margin",
      label: "Equivalence margin (M, odds ratio)",
      hint: "The true OR must lie within (1/M, M)",
      min: 1.1,
      max: 3,
      step: 0.01,
      default: 1.5,
      solveMin: 1.001,
      solveMax: 10,
      format: fmt2,
      symbol: "M",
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
  sensitivityParam: "p1",
  power: equivalenceProportionsORPower,
  effectVariants(v) {
    // ±25% on the log scale: M^1.25 is a wider (easier) band,
    // M^0.75 a tighter one.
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
    "Reject both H0a: OR ≤ 1/M and H0b: OR ≥ M at level α;  true p2 implied by p1 and OR;  " +
    "SE = √(1/(n1·p1·(1−p1)) + 1/(n2·p2·(1−p2)));  " +
    "power = max(0, Φ((ln M − ln OR)/SE − z[1−α]) + Φ((ln M + ln OR)/SE − z[1−α]) − 1).",
  citation:
    "Chow SC, Shao J, Wang H (2008), Sample Size Calculations in Clinical Research, 2nd ed., §4.6 (odds ratio tests); Schuirmann DJ (1987), J Pharmacokinet Biopharm 15:657–680.",
};
