/**
 * Validation of the cluster-randomized (continuous) design.
 *
 * Anchors:
 * - m = 1 collapses to an individually randomized two-sample t-test
 *   (same df, same ncp), so it must agree with the validated t engine
 *   to machine precision, at any ICC.
 * - ICC = 0 with m > 1 differs from the t engine only through the
 *   cluster-level degrees of freedom, so power must be slightly lower
 *   but within 0.02 for a moderate number of clusters (the df penalty
 *   at K = 30, df 58 vs 598, is worth ~0.013 power at d = 0.2).
 * - Textbook design-effect arithmetic: d = 0.2, m = 20, ICC = 0.05
 *   gives DEFF = 1.95; the ~394 effective participants per arm needed
 *   at 80% power then require K ≈ 39–41 clusters per arm.
 */

import { describe, it, expect } from "vitest";
import { clusterContinuous } from "./clusterContinuous";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";

const base = { K: 10, m: 20, icc: 0.05, d: 0.5, alpha: 0.05, tails: 2 };

describe("cluster randomized power", () => {
  it("m = 1 equals the two-sample t-test exactly, at any ICC", () => {
    for (const K of [5, 20, 64]) {
      for (const icc of [0, 0.05, 0.2]) {
        const viaCluster = clusterContinuous.power({
          ...base,
          K,
          m: 1,
          icc,
        });
        const viaT = twoSampleT.power({
          n1: K,
          ratio: 1,
          d: base.d,
          alpha: 0.05,
          tails: 2,
        });
        expect(Math.abs(viaCluster - viaT)).toBeLessThan(1e-12);
      }
    }
  });

  it("ICC = 0 is the t-test up to the cluster-df penalty", () => {
    const viaCluster = clusterContinuous.power({
      ...base,
      K: 30,
      m: 10,
      icc: 0,
      d: 0.2,
    });
    const viaT = twoSampleT.power({
      n1: 300,
      ratio: 1,
      d: 0.2,
      alpha: 0.05,
      tails: 2,
    });
    expect(viaCluster).toBeLessThan(viaT);
    expect(viaT - viaCluster).toBeLessThan(0.02);
  });

  it("solves K ≈ 39–41 per arm for d=0.2, m=20, ICC=0.05, 80% power", () => {
    const r = solveForParam(clusterContinuous, "K", 0.8, {
      ...base,
      d: 0.2,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(38);
    expect(r.value!).toBeLessThan(41.5);
  });

  it("is monotone decreasing in ICC", () => {
    let prev = 1;
    for (const icc of [0, 0.02, 0.05, 0.1, 0.2]) {
      const p = clusterContinuous.power({ ...base, K: 10, m: 50, icc });
      expect(p).toBeLessThan(prev);
      prev = p;
    }
  });

  it("reports the ICC ceiling when cluster size cannot reach the target", () => {
    // K/ICC = 80 effective per arm at most: 90% power is out of reach.
    const r = solveForParam(clusterContinuous, "m", 0.9, {
      ...base,
      K: 4,
      d: 0.3,
      icc: 0.05,
    });
    expect(r.value).toBeNull();
    expect(r.message).toContain("out of reach");
  });

  it("round-trips: solve K and d, plug back", () => {
    const rK = solveForParam(clusterContinuous, "K", 0.9, base);
    expect(rK.value).not.toBeNull();
    expect(clusterContinuous.power({ ...base, K: rK.value! })).toBeCloseTo(
      0.9,
      6,
    );
    const rd = solveForParam(clusterContinuous, "d", 0.9, base);
    expect(rd.value).not.toBeNull();
    expect(clusterContinuous.power({ ...base, d: rd.value! })).toBeCloseTo(
      0.9,
      6,
    );
  });
});
