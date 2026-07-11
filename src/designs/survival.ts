/**
 * Time-to-event: two-arm log-rank / Cox test (Schoenfeld 1981, 1983).
 *
 * Survival trials are powered by EVENTS, not participants:
 *   power = Φ(|log HR|·√(E·p·q) − z[1−α/2])
 * where p, q are the allocation fractions and E the total expected
 * events at analysis. Participants convert to events through an
 * exponential survival model with uniform accrual: a subject accrued
 * over [0, a] and analysed after a further f of follow-up has event
 * probability
 *   P(λ) = 1 − e^(−λf) · (1 − e^(−λa)) / (λa),   λ = ln2 / median.
 * The control hazard comes from the control median; the intervention
 * hazard is HR times that.
 *
 * Dropout is exponential censoring competing with the event: with
 * dropout hazard λd (from the "dropout by 12 months" input,
 * λd = −ln(1 − rate)/12), a subject's chance of contributing an event
 * is the cause-specific fraction of the same integral:
 *   P(event) = λ/(λ + λd) · P_any(λ + λd)
 * where P_any is the no-dropout formula evaluated at the combined
 * hazard. Set dropout to 0 to recover the pure model.
 * Validation cases in survival.test.ts (the classic Schoenfeld event
 * counts: 88 events for HR = 0.5 at 90% power, 1:1, two-sided 0.05).
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";

/** P(event by analysis) under hazard lambda, accrual a, follow-up f. */
export function eventProb(lambda: number, a: number, f: number): number {
  const la = lambda * a;
  const frac = la < 1e-8 ? 1 - la / 2 : (1 - Math.exp(-la)) / la;
  return 1 - Math.exp(-lambda * f) * frac;
}

/** P(event) when exponential dropout (hazard ld) competes. */
export function eventProbWithDropout(
  lambda: number,
  ld: number,
  a: number,
  f: number,
): number {
  if (ld <= 0) return eventProb(lambda, a, f);
  return (lambda / (lambda + ld)) * eventProb(lambda + ld, a, f);
}

/** Total expected events across both arms. */
export function expectedEvents(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  const l1 = Math.LN2 / v.median1;
  const l2 = l1 * v.hr;
  const ld = -Math.log(1 - (v.dropout12 ?? 0)) / 12;
  return (
    n1 * eventProbWithDropout(l1, ld, v.accrual, v.followup) +
    n2 * eventProbWithDropout(l2, ld, v.accrual, v.followup)
  );
}

export function survivalPower(v: ParamValues): number {
  const n1 = v.n1;
  const n2 = v.ratio * v.n1;
  if (n1 < 1 || n2 < 1) return 0;
  const p = n1 / (n1 + n2);
  const q = 1 - p;
  const E = expectedEvents(v);
  const z = normQuantile(v.tails === 2 ? 1 - v.alpha / 2 : 1 - v.alpha);
  const b = Math.abs(Math.log(v.hr)) * Math.sqrt(E * p * q);
  const upper = normCdf(b - z);
  return v.tails === 1 ? upper : upper + normCdf(-b - z);
}

const months = (x: number) => `${x.toFixed(0)} mo`;

export const survival: Design = {
  id: "survival",
  name: "Time to event",
  summary:
    "Two-arm trial with a survival outcome, analysed by log-rank test or Cox model. What drives power is the number of events, so calendar time matters: the accrual and follow-up periods, together with the control arm's median survival, determine how many of your participants will have had an event by the analysis. Dropout competes with the event as exponential censoring.",
  params: [
    {
      id: "n1",
      label: "n per arm (control)",
      hint: "Participants randomized to control",
      min: 10,
      max: 2000,
      step: 5,
      default: 150,
      integer: true,
      solveMin: 2,
      solveMax: 2000000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "ratio",
      label: "Allocation ratio (n₂ / n₁)",
      hint: "1 means equal arms",
      min: 0.25,
      max: 4,
      step: 0.05,
      default: 1,
      format: (x) => x.toFixed(2),
    },
    {
      id: "hr",
      label: "Hazard ratio (HR)",
      hint: "Intervention vs control; HR < 1 favours the intervention",
      min: 0.1,
      max: 1.5,
      step: 0.01,
      default: 0.7,
      solveMin: 0.05,
      solveMax: 0.999,
      format: (x) => x.toFixed(2),
      symbol: "HR",
    },
    {
      id: "median1",
      label: "Control median survival",
      hint: "Median time to event in the control arm (months)",
      min: 1,
      max: 120,
      step: 1,
      default: 12,
      format: months,
    },
    {
      id: "accrual",
      label: "Accrual period",
      hint: "Months of uniform recruitment",
      min: 1,
      max: 120,
      step: 1,
      default: 24,
      format: months,
    },
    {
      id: "followup",
      label: "Further follow-up",
      hint: "Months between end of accrual and analysis",
      min: 0,
      max: 120,
      step: 1,
      default: 12,
      format: months,
    },
    {
      id: "dropout12",
      label: "Dropout by 12 months",
      hint: "Fraction lost to follow-up in the first year (exponential)",
      min: 0,
      max: 0.5,
      step: 0.01,
      default: 0,
      format: (x) => `${(x * 100).toFixed(0)}%`,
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
  ],
  solvables: ["n1", "hr"],
  sampleParam: "n1",
  effectParam: "hr",
  sensitivityParam: "dropout12",
  power: survivalPower,
  effectVariants(v) {
    // Scale on the log-HR axis, where the effect lives.
    return [0.75, 1, 1.25].map((m) => {
      const hr = Math.exp(m * Math.log(v.hr));
      return {
        label: `HR = ${hr.toFixed(2)}`,
        main: m === 1,
        values: { ...v, hr },
      };
    });
  },
  describeN(v) {
    const n1 = Math.ceil(v.n1);
    const n2 = Math.ceil(v.ratio * v.n1);
    const E = expectedEvents({ ...v, n1 });
    return `${n1} + ${n2} = ${n1 + n2} participants · ~${Math.round(E)} expected events`;
  },
  formula:
    "λ1 = ln2/median1;  λ2 = HR·λ1;  λd = −ln(1 − dropout)/12;  " +
    "P(event; λ) = λ/(λ+λd)·[1 − e^(−(λ+λd)f)·(1 − e^(−(λ+λd)a))/((λ+λd)a)];  " +
    "E = n1·P(λ1) + n2·P(λ2);  power = Φ(|log HR|·√(E·p·q) − z[1−α/2]) " +
    "with p, q the allocation fractions (Schoenfeld).",
  citation:
    "Schoenfeld DA (1983), Sample-size formula for the proportional-hazards regression model, Biometrics 39:499–503.",
};
