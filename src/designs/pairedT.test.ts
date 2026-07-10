/**
 * Validation of the paired t-test design.
 *
 * External reference (tolerance ±0.5 on continuous n, ±0.01 on power):
 * R pwr::pwr.t.test(d = 0.5, power = 0.8, type = "paired") gives
 * n = 33.37 pairs.
 */

import { describe, it, expect } from "vitest";
import { pairedT } from "./pairedT";
import { solveForParam } from "../lib/solve";

const base = { n: 30, dz: 0.5, alpha: 0.05, tails: 2 };

describe("paired t power", () => {
  it("solves n ≈ 33.4 pairs for 80% power at dz = 0.5 (pwr.t.test paired)", () => {
    const r = solveForParam(pairedT, "n", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(32.9);
    expect(r.value!).toBeLessThan(33.9);
  });

  it("round-trips: solve dz, plug back", () => {
    const r = solveForParam(pairedT, "dz", 0.9, base);
    expect(r.value).not.toBeNull();
    expect(pairedT.power({ ...base, dz: r.value! })).toBeCloseTo(0.9, 6);
  });

  it("power at the null is alpha", () => {
    expect(pairedT.power({ ...base, dz: 1e-9 })).toBeCloseTo(0.05, 4);
  });

  it("is monotone in n", () => {
    let prev = 0;
    for (const n of [5, 10, 20, 40, 80]) {
      const p = pairedT.power({ ...base, n });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("one-sided beats two-sided", () => {
    expect(pairedT.power({ ...base, tails: 1 })).toBeGreaterThan(
      pairedT.power(base),
    );
  });
});
