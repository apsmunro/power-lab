/**
 * Validation of the correlation design.
 *
 * External reference (tolerance ±1 on continuous n, ±0.01 on power):
 * R pwr::pwr.r.test(r = 0.3, power = 0.8) gives n = 84.7 (Cohen's
 * table rounds to 85).
 */

import { describe, it, expect } from "vitest";
import { correlation } from "./correlation";
import { solveForParam } from "../lib/solve";

const base = { n: 50, r: 0.3, alpha: 0.05, tails: 2 };

describe("correlation power", () => {
  it("solves n ≈ 85 for 80% power at r = 0.3 (pwr.r.test)", () => {
    const res = solveForParam(correlation, "n", 0.8, base);
    expect(res.value).not.toBeNull();
    expect(res.value!).toBeGreaterThan(83.7);
    expect(res.value!).toBeLessThan(85.7);
  });

  it("power at n = 85, r = 0.3 is ~80%", () => {
    const p = correlation.power({ ...base, n: 85 });
    expect(p).toBeGreaterThan(0.79);
    expect(p).toBeLessThan(0.815);
  });

  it("power near the null is ~alpha", () => {
    const p = correlation.power({ ...base, n: 100, r: 1e-7 });
    expect(Math.abs(p - 0.05)).toBeLessThan(0.01);
  });

  it("round-trips: solve r, plug back", () => {
    const res = solveForParam(correlation, "r", 0.9, base);
    expect(res.value).not.toBeNull();
    expect(correlation.power({ ...base, r: res.value! })).toBeCloseTo(0.9, 6);
  });

  it("is monotone in n and r", () => {
    let prev = 0;
    for (const n of [10, 25, 50, 100, 200]) {
      const p = correlation.power({ ...base, n });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const r of [0.1, 0.2, 0.4, 0.6]) {
      const p = correlation.power({ ...base, r });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });
});
