/**
 * Cluster-randomized trial, continuous outcome (Donner & Klar).
 *
 * Whole clusters (practices, wards, schools) are randomized, and
 * outcomes within a cluster are correlated (intra-cluster correlation
 * ICC). That correlation inflates the variance by the design effect
 *   DEFF = 1 + (m − 1)·ICC
 * so K clusters of m participants are worth only K·m / DEFF
 * independent participants. Power is a two-sample t-test on the
 * effective sample size, with degrees of freedom from the number of
 * clusters, not participants:
 *   df  = 2(K − 1)
 *   ncp = d·√(K·m / (2·DEFF))
 *
 * The ICC also imposes a ceiling: as m → ∞ the effective size per arm
 * approaches K/ICC, so past a point bigger clusters cannot rescue an
 * underpowered design — only more clusters can. Solving for cluster
 * size will tell you when you have hit that wall.
 * Validation cases in clusterContinuous.test.ts, anchored by exact
 * agreement with the two-sample t engine at m = 1.
 */

import type { Design, ParamValues } from "../lib/design";
import { tQuantile, noncentralTSF } from "../lib/distributions";

export function clusterContinuousPower(v: ParamValues): number {
  const K = v.K;
  const m = v.m;
  const d = v.d;
  const alpha = v.alpha;
  const tails = v.tails;
  const df = 2 * (K - 1);
  if (df < 1 || m < 1) return 0;
  const deff = 1 + (m - 1) * v.icc;
  const ncp = d * Math.sqrt((K * m) / (2 * deff));
  if (tails === 2) {
    const c = tQuantile(1 - alpha / 2, df);
    return noncentralTSF(c, df, ncp) + noncentralTSF(c, df, -ncp);
  }
  const c = tQuantile(1 - alpha, df);
  return noncentralTSF(c, df, ncp);
}

export const clusterContinuous: Design = {
  id: "cluster-continuous",
  name: "Cluster randomized",
  summary:
    "Randomize whole clusters — practices, wards, schools — rather than individuals, with a continuous outcome. Outcomes within a cluster are correlated (the ICC), which inflates the variance by the design effect 1 + (m−1)·ICC and caps how much power big clusters can buy: past a point, only more clusters help.",
  params: [
    {
      id: "K",
      label: "Clusters per arm (K)",
      hint: "Practices, wards, or sites randomized to each arm",
      min: 2,
      max: 100,
      step: 1,
      default: 10,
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
      id: "d",
      label: "Effect size (Cohen's d)",
      hint: "Difference in means, in total-SD units",
      min: 0.05,
      max: 2,
      step: 0.01,
      default: 0.5,
      solveMin: 0.001,
      solveMax: 5,
      format: (x) => x.toFixed(2),
      symbol: "d",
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
  solvables: ["K", "m", "d"],
  sampleParam: "K",
  effectParam: "d",
  sensitivityParam: "icc",
  power: clusterContinuousPower,
  describeN(v) {
    const K = Math.ceil(v.K);
    const m = Math.ceil(v.m);
    const deff = 1 + (m - 1) * v.icc;
    return `${K} clusters × ${m} = ${K * m} per arm (${2 * K * m} total) · design effect ${deff.toFixed(2)}`;
  },
  formula:
    "DEFF = 1 + (m − 1)·ICC;  df = 2(K − 1);  ncp = d·√(K·m/(2·DEFF));  " +
    "power = P(T > t[1−α/2, df]) + P(T < −t[1−α/2, df]) with T ~ noncentral t(df, ncp).",
  citation:
    "Donner A, Klar N (2000), Design and Analysis of Cluster Randomization Trials in Health Research.",
};
