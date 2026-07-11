/**
 * Cluster-randomized trial, binary outcome (Donner & Klar).
 *
 * Whole clusters are randomized and the outcome is an event rate.
 * Within-cluster correlation (ICC, on the proportion scale) inflates
 * the variance by the design effect
 *   DEFF = 1 + (m − 1)·ICC
 * so K clusters of m are worth n_eff = K·m / DEFF independent
 * participants per arm. Power is the two-proportions z test run on
 * n_eff (SE pooled under H0, unpooled under H1, as in the individually
 * randomized engine), with the critical value taken from the t
 * distribution on cluster-level degrees of freedom df = 2(K − 1) —
 * the same df penalty as the continuous cluster design.
 * The ICC ceiling applies here too: as m → ∞, n_eff per arm tops out
 * at K/ICC, so past a point only more clusters help.
 * Validation cases in clusterBinary.test.ts, anchored by agreement
 * with the two-proportions engine when clustering vanishes.
 */

import type { Design, ParamValues } from "../lib/design";
import { normCdf } from "../lib/special";
import { tQuantile } from "../lib/distributions";

export function clusterBinaryPower(v: ParamValues): number {
  const K = v.K;
  const m = v.m;
  const p1 = v.p1;
  const p2 = v.p2;
  const df = 2 * (K - 1);
  if (df < 1 || m < 1) return 0;
  const deff = 1 + (m - 1) * v.icc;
  const neff = (K * m) / deff;
  const delta = Math.abs(p2 - p1);
  const pbar = (p1 + p2) / 2;
  const se0 = Math.sqrt((pbar * (1 - pbar) * 2) / neff);
  const se1 = Math.sqrt((p1 * (1 - p1) + p2 * (1 - p2)) / neff);
  const c = tQuantile(v.tails === 2 ? 1 - v.alpha / 2 : 1 - v.alpha, df);
  const upper = normCdf((delta - c * se0) / se1);
  if (v.tails === 1) return upper;
  return upper + normCdf((-delta - c * se0) / se1);
}

const pct = (x: number) => `${(x * 100).toFixed(0)}%`;

export const clusterBinary: Design = {
  id: "cluster-binary",
  name: "Cluster randomized (rates)",
  summary:
    "Randomize whole clusters with a binary outcome — event rates compared between arms. The ICC inflates the variance by the design effect 1 + (m−1)·ICC exactly as in the continuous case, and degrees of freedom come from clusters, not participants. Effective sample size per arm is capped at K/ICC: past a point, bigger clusters cannot rescue an underpowered design.",
  params: [
    {
      id: "K",
      label: "Clusters per arm (K)",
      hint: "Practices, wards, or sites randomized to each arm",
      min: 2,
      max: 100,
      step: 1,
      default: 15,
      integer: true,
      solveMin: 2,
      solveMax: 10000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "m",
      label: "Cluster size (m)",
      hint: "Participants per cluster",
      min: 1,
      max: 500,
      step: 1,
      default: 20,
      integer: true,
      solveMin: 1,
      solveMax: 100000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "icc",
      label: "Intra-cluster correlation",
      hint: "Typical primary-care values: 0.01–0.05",
      min: 0,
      max: 0.2,
      step: 0.005,
      default: 0.05,
      format: (x) => x.toFixed(3),
    },
    {
      id: "p1",
      label: "Event rate, control (p₁)",
      hint: "Expected proportion with the event in the control arm",
      min: 0.01,
      max: 0.99,
      step: 0.01,
      default: 0.2,
      format: pct,
    },
    {
      id: "p2",
      label: "Event rate, intervention (p₂)",
      hint: "Expected proportion with the event in the intervention arm",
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
  ],
  solvables: ["K", "m"],
  sampleParam: "K",
  effectParam: "p2",
  sensitivityParam: "icc",
  power: clusterBinaryPower,
  effectVariants(v) {
    // Scale the rate difference, not p2 itself.
    return [0.75, 1, 1.25].map((mult) => {
      const p2 = Math.min(0.995, Math.max(0.005, v.p1 + (v.p2 - v.p1) * mult));
      return {
        label: `Δ = ${(p2 - v.p1).toFixed(2)}`,
        main: mult === 1,
        values: { ...v, p2 },
      };
    });
  },
  describeN(v) {
    const K = Math.ceil(v.K);
    const m = Math.ceil(v.m);
    const deff = 1 + (m - 1) * v.icc;
    return `${K} clusters × ${m} = ${K * m} per arm (${2 * K * m} total) · design effect ${deff.toFixed(2)}`;
  },
  formula:
    "DEFF = 1 + (m − 1)·ICC;  n_eff = K·m/DEFF per arm;  df = 2(K − 1);  " +
    "SE0 = √(2·p̄(1−p̄)/n_eff) with p̄ = (p1+p2)/2;  SE1 = √((p1(1−p1) + p2(1−p2))/n_eff);  " +
    "power = Φ((|Δ| − t[1−α/2, df]·SE0)/SE1) + Φ((−|Δ| − t[1−α/2, df]·SE0)/SE1).",
  citation:
    "Donner A, Klar N (2000), Design and Analysis of Cluster Randomization Trials in Health Research.",
};
