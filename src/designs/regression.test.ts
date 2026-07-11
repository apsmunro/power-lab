/**
 * Validation of the regression (R² increment) design.
 *
 * Anchors:
 * - Null calibration is exact: f² = 0 gives λ = 0, so power must equal
 *   α to machine precision at any df.
 * - Cross-engine: u = 1, w = 0 is the test of a simple regression
 *   slope, which for bivariate-normal data is the correlation test at
 *   r = √(f²/(1+f²)). The two engines use different approximations
 *   (fixed-X noncentral F vs Fisher z), so agreement is required to
 *   0.02, not machine precision.
 * - Published: pwr::pwr.f2.test(u = 3, f2 = 0.15, power = 0.8) gives
 *   v = 72.7, i.e. n = u + v + 1 ≈ 77.
 */

import { describe, it, expect } from "vitest";
import { regression } from "./regression";
import { correlation } from "./correlation";
import { solveForParam } from "../lib/solve";

const base = { n: 100, kTested: 1, kCov: 0, f2: 0.15, alpha: 0.05 };

describe("regression (R² increment) power", () => {
  it("equals alpha exactly at f² = 0", () => {
    for (const n of [20, 100, 500]) {
      for (const kTested of [1, 3]) {
        const p = regression.power({ ...base, n, kTested, f2: 0 });
        expect(p).toBeCloseTo(0.05, 10);
      }
    }
  });

  it("u = 1, w = 0 agrees with the correlation engine at r² = f²/(1+f²)", () => {
    // f² = 1/19 gives r² = 0.05, r ≈ 0.2236.
    const f2 = 1 / 19;
    const r = Math.sqrt(f2 / (1 + f2));
    for (const n of [50, 100, 200]) {
      const viaF = regression.power({ ...base, n, f2 });
      const viaR = correlation.power({ n, r, alpha: 0.05, tails: 2 });
      expect(Math.abs(viaF - viaR)).toBeLessThan(0.02);
    }
  });

  it("solves n ≈ 77 for u = 3, f² = 0.15, 80% power (pwr.f2.test)", () => {
    const r = solveForParam(regression, "n", 0.8, {
      ...base,
      kTested: 3,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(74);
    expect(r.value!).toBeLessThan(79.5);
  });

  it("is monotone increasing in f² and in n", () => {
    let prev = 0;
    for (const f2 of [0.02, 0.05, 0.15, 0.35]) {
      const p = regression.power({ ...base, f2 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const n of [20, 50, 100, 400]) {
      const p = regression.power({ ...base, n, f2: 0.05 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("covariates cost power at the same f² (df and λ penalty)", () => {
    const plain = regression.power({ ...base, n: 40 });
    const adjusted = regression.power({ ...base, n: 40, kCov: 10 });
    expect(adjusted).toBeLessThan(plain);
  });

  it("is zero when the error df run out", () => {
    expect(regression.power({ ...base, n: 5, kTested: 3, kCov: 1 })).toBe(0);
  });

  it("round-trips: solve n and f², plug back", () => {
    const rn = solveForParam(regression, "n", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(regression.power({ ...base, n: rn.value! })).toBeCloseTo(0.9, 6);
    const rf = solveForParam(regression, "f2", 0.9, base);
    expect(rf.value).not.toBeNull();
    expect(regression.power({ ...base, f2: rf.value! })).toBeCloseTo(0.9, 6);
  });
});
