/**
 * Validation of the non-inferiority (rates) design.
 *
 * External reference (hand-derivable, tolerance ±2 on continuous n):
 * p1 = p2 = 0.9, δ = 0.05, one-sided α = 0.025, 80% power →
 * n = (z[0.975] + z[0.80])²·(p1q1 + p2q2)/δ²
 *   = 7.849·0.18/0.0025 = 565.2 per group.
 */

import { describe, it, expect } from "vitest";
import { niProportions } from "./niProportions";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 200,
  ratio: 1,
  p1: 0.9,
  p2: 0.9,
  margin: 0.05,
  alpha: 0.025,
};

describe("non-inferiority (rates) power", () => {
  it("solves n ≈ 565/group for the classic 90%-vs-90%, δ=0.05 case", () => {
    const r = solveForParam(niProportions, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(563);
    expect(r.value!).toBeLessThan(568);
  });

  it("power is exactly alpha when the truth sits on the margin", () => {
    // p2 = p1 − δ: the null boundary.
    const p = niProportions.power({ ...base, p2: 0.85 });
    expect(p).toBeCloseTo(0.025, 6);
  });

  it("a truly worse intervention needs many more participants", () => {
    const equal = solveForParam(niProportions, "n1", 0.8, base);
    const worse = solveForParam(niProportions, "n1", 0.8, {
      ...base,
      p2: 0.88,
    });
    expect(worse.value!).toBeGreaterThan(2 * equal.value!);
  });

  it("is monotone in n and margin", () => {
    let prev = 0;
    for (const n1 of [100, 200, 400, 800]) {
      const p = niProportions.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const margin of [0.02, 0.04, 0.08, 0.12]) {
      const p = niProportions.power({ ...base, margin });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("round-trips: solve n and margin, plug back", () => {
    const rn = solveForParam(niProportions, "n1", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(niProportions.power({ ...base, n1: rn.value! })).toBeCloseTo(
      0.9,
      6,
    );
    const rm = solveForParam(niProportions, "margin", 0.9, base);
    expect(rm.value).not.toBeNull();
    expect(niProportions.power({ ...base, margin: rm.value! })).toBeCloseTo(
      0.9,
      6,
    );
  });
});
