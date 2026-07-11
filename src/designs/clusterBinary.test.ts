/**
 * Validation of the cluster-randomized (binary) design.
 *
 * Anchors:
 * - Clustering off, K large: ICC = 0 makes DEFF = 1 and large K makes
 *   the cluster-df t critical value ≈ z, so power must match the
 *   independently validated two-proportions engine closely.
 * - m = 1 differs from two proportions only through the cluster-level
 *   degrees of freedom, so power is slightly lower but within 0.02.
 * - Textbook design-effect arithmetic: p = 0.20 vs 0.35 needs ≈ 138
 *   per arm unclustered; with m = 20, ICC = 0.05 (DEFF = 1.95) that
 *   effective size plus the df penalty needs K ≈ 14–15 clusters/arm.
 * - The ICC ceiling (n_eff per arm → K/ICC as m → ∞) must surface as
 *   "out of reach" when solving for cluster size.
 */

import { describe, it, expect } from "vitest";
import { clusterBinary } from "./clusterBinary";
import { twoProportions } from "./twoProportions";
import { solveForParam } from "../lib/solve";

const base = {
  K: 15,
  m: 20,
  icc: 0.05,
  p1: 0.2,
  p2: 0.35,
  alpha: 0.05,
  tails: 2,
};

describe("cluster randomized (binary) power", () => {
  it("ICC = 0 with many clusters matches the two-proportions engine", () => {
    const viaCluster = clusterBinary.power({
      ...base,
      K: 200,
      m: 5,
      icc: 0,
      p2: 0.25,
    });
    const viaProp = twoProportions.power({
      n1: 1000,
      ratio: 1,
      p1: 0.2,
      p2: 0.25,
      alpha: 0.05,
      tails: 2,
      cc: 0,
    });
    expect(Math.abs(viaCluster - viaProp)).toBeLessThan(0.01);
  });

  it("m = 1 is the two-proportions test up to the cluster-df penalty", () => {
    const viaCluster = clusterBinary.power({ ...base, K: 50, m: 1, p2: 0.4 });
    const viaProp = twoProportions.power({
      n1: 50,
      ratio: 1,
      p1: 0.2,
      p2: 0.4,
      alpha: 0.05,
      tails: 2,
      cc: 0,
    });
    expect(viaCluster).toBeLessThan(viaProp);
    expect(viaProp - viaCluster).toBeLessThan(0.02);
  });

  it("solves K ≈ 14–15 per arm for p 0.20→0.35, m=20, ICC=0.05, 80% power", () => {
    const r = solveForParam(clusterBinary, "K", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(13.5);
    expect(r.value!).toBeLessThan(15.5);
  });

  it("is monotone decreasing in ICC", () => {
    let prev = 1;
    for (const icc of [0, 0.02, 0.05, 0.1, 0.2]) {
      const p = clusterBinary.power({ ...base, K: 10, m: 50, icc });
      expect(p).toBeLessThan(prev);
      prev = p;
    }
  });

  it("reports the ICC ceiling when cluster size cannot reach the target", () => {
    // n_eff per arm tops out near K/ICC = 80: 90% power is out of reach.
    const r = solveForParam(clusterBinary, "m", 0.9, {
      ...base,
      K: 4,
    });
    expect(r.value).toBeNull();
    expect(r.message).toContain("out of reach");
  });

  it("round-trips: solve K and m, plug back", () => {
    const rK = solveForParam(clusterBinary, "K", 0.9, base);
    expect(rK.value).not.toBeNull();
    expect(clusterBinary.power({ ...base, K: rK.value! })).toBeCloseTo(0.9, 6);
    const rm = solveForParam(clusterBinary, "m", 0.8, { ...base, K: 10 });
    expect(rm.value).not.toBeNull();
    expect(
      clusterBinary.power({ ...base, K: 10, m: rm.value! }),
    ).toBeCloseTo(0.8, 6);
  });
});
