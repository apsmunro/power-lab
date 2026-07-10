/**
 * Validation of the non-inferiority (means) design.
 *
 * Anchor: with true difference 0, the shifted-null test is exactly a
 * one-sided superiority t-test with d = δ, so it must agree with the
 * validated two-sample t engine to machine precision.
 * Hand check: δ = 0.3, α = 0.025, 80% power → normal approximation
 * n = 2·(z[0.975] + z[0.80])²/δ² = 174.4/group; the t answer is a
 * shade above.
 */

import { describe, it, expect } from "vitest";
import { niMeans } from "./niMeans";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";

const base = { n1: 100, ratio: 1, diff: 0, margin: 0.3, alpha: 0.025 };

describe("non-inferiority (means) power", () => {
  it("Δ = 0 equals the one-sided t-test with d = δ, exactly", () => {
    for (const n1 of [20, 100, 400]) {
      for (const margin of [0.2, 0.3, 0.5]) {
        const viaNi = niMeans.power({ ...base, n1, margin });
        const viaT = twoSampleT.power({
          n1,
          ratio: 1,
          d: margin,
          alpha: 0.025,
          tails: 1,
        });
        expect(Math.abs(viaNi - viaT)).toBeLessThan(1e-12);
      }
    }
  });

  it("solves n ≈ 175/group for δ = 0.3 at 80% power", () => {
    const r = solveForParam(niMeans, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(174);
    expect(r.value!).toBeLessThan(177.5);
  });

  it("power is alpha when the truth sits on the margin (Δ = −δ)", () => {
    const p = niMeans.power({ ...base, diff: -0.3 });
    expect(p).toBeCloseTo(0.025, 4);
  });

  it("a truly worse intervention needs many more participants", () => {
    const equal = solveForParam(niMeans, "n1", 0.8, base);
    const worse = solveForParam(niMeans, "n1", 0.8, { ...base, diff: -0.1 });
    expect(worse.value!).toBeGreaterThan(2 * equal.value!);
  });

  it("round-trips: solve n and margin, plug back", () => {
    const rn = solveForParam(niMeans, "n1", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(niMeans.power({ ...base, n1: rn.value! })).toBeCloseTo(0.9, 6);
    const rm = solveForParam(niMeans, "margin", 0.9, base);
    expect(rm.value).not.toBeNull();
    expect(niMeans.power({ ...base, margin: rm.value! })).toBeCloseTo(0.9, 6);
  });

  it("is monotone in n and margin", () => {
    let prev = 0;
    for (const n1 of [50, 100, 200, 400]) {
      const p = niMeans.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const margin of [0.1, 0.2, 0.4, 0.6]) {
      const p = niMeans.power({ ...base, margin });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });
});
