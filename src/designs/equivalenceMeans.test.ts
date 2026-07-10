/**
 * Validation of the equivalence (TOST) design.
 *
 * Anchors:
 * - Large-sample z approximation (hand-derivable): power ≈
 *   Φ((δ−Δ)/SE − z[1−α]) + Φ((δ+Δ)/SE − z[1−α]) − 1. At Δ = 0,
 *   δ = 0.3, α = 0.05, n = 200/group this gives 0.8246; the exact
 *   t-based answer must sit within 0.005. Solving 80% power gives
 *   n ≈ 190–193.
 * - Joint ⊂ marginal: TOST power can never exceed the one-sided
 *   non-inferiority power at the same margin (checked against the
 *   independently validated NI engine).
 * - Degenerate limit: sending the upper shift to −∞ recovers the
 *   plain noncentral t survival function.
 */

import { describe, it, expect } from "vitest";
import { equivalenceMeans } from "./equivalenceMeans";
import { niMeans } from "./niMeans";
import { solveForParam } from "../lib/solve";
import {
  noncentralTSF,
  noncentralTJointProb,
  normQuantile,
} from "../lib/distributions";
import { normCdf } from "../lib/special";

const base = { n1: 100, ratio: 1, diff: 0, margin: 0.3, alpha: 0.05 };

describe("equivalence (TOST) power", () => {
  it("matches the z approximation at n = 200/group", () => {
    const n = 200;
    const se = Math.sqrt(2 / n);
    const z = normQuantile(0.95);
    const zApprox =
      normCdf(0.3 / se - z) + normCdf(0.3 / se - z) - 1;
    const exact = equivalenceMeans.power({ ...base, n1: n });
    expect(Math.abs(exact - zApprox)).toBeLessThan(0.005);
  });

  it("solves n ≈ 191/group for 80% power at δ = 0.3", () => {
    const r = solveForParam(equivalenceMeans, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(189.5);
    expect(r.value!).toBeLessThan(193.5);
  });

  it("never exceeds one-sided non-inferiority power at the same margin", () => {
    for (const n1 of [30, 100, 300]) {
      for (const diff of [0, -0.1]) {
        const tost = equivalenceMeans.power({ ...base, n1, diff });
        const ni = niMeans.power({
          n1,
          ratio: 1,
          diff,
          margin: 0.3,
          alpha: 0.05,
        });
        expect(tost).toBeLessThanOrEqual(ni + 1e-12);
      }
    }
  });

  it("is near zero below the minimum feasible n, whatever the truth", () => {
    // n = 4/group: the 90% CI cannot fit inside ±0.3 SD.
    const p = equivalenceMeans.power({ ...base, n1: 4 });
    expect(p).toBeLessThan(1e-4);
  });

  it("is symmetric in ±Δ and decreasing in |Δ|", () => {
    const plus = equivalenceMeans.power({ ...base, diff: 0.15 });
    const minus = equivalenceMeans.power({ ...base, diff: -0.15 });
    expect(plus).toBeCloseTo(minus, 10);
    let prev = 1;
    for (const diff of [0, 0.08, 0.15, 0.25]) {
      const p = equivalenceMeans.power({ ...base, n1: 300, diff });
      expect(p).toBeLessThan(prev + 1e-12);
      prev = p;
    }
  });

  it("stays at or below alpha when the truth sits on the margin", () => {
    const p = equivalenceMeans.power({ ...base, n1: 500, diff: 0.3 });
    expect(p).toBeLessThan(0.05 + 0.005);
  });

  it("round-trips: solve n and margin, plug back", () => {
    const rn = solveForParam(equivalenceMeans, "n1", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(equivalenceMeans.power({ ...base, n1: rn.value! })).toBeCloseTo(
      0.9,
      6,
    );
    const rm = solveForParam(equivalenceMeans, "margin", 0.9, base);
    expect(rm.value).not.toBeNull();
    expect(
      equivalenceMeans.power({ ...base, margin: rm.value! }),
    ).toBeCloseTo(0.9, 6);
  });
});

describe("noncentralTJointProb", () => {
  it("recovers the plain survival function when the second bound vanishes", () => {
    for (const df of [5, 30, 200]) {
      for (const d1 of [0, 1.5, 3]) {
        const joint = noncentralTJointProb(2, df, d1, -1e6);
        const sf = noncentralTSF(2, df, d1);
        expect(Math.abs(joint - sf)).toBeLessThan(1e-9);
      }
    }
  });
});
