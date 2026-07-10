/**
 * Validation of the one-way ANOVA design.
 *
 * External reference (tolerance ±1 on continuous n):
 * R pwr::pwr.anova.test(k = 4, f = 0.25, power = 0.8) gives n = 44.6
 * per group (Cohen's table rounds to 45).
 *
 * Internal reference: at k = 2 the global F test is exactly the
 * two-sided two-sample t-test (F = T², f = d/2), so the two designs —
 * implemented on different distributions (noncentral F series vs
 * noncentral t quadrature) — must agree to high precision.
 */

import { describe, it, expect } from "vitest";
import { oneWayAnova } from "./oneWayAnova";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";

const base = { k: 4, n: 20, f: 0.25, alpha: 0.05 };

describe("one-way ANOVA power", () => {
  it("solves n ≈ 44.6/group for 80% power at k=4, f=0.25 (pwr.anova.test)", () => {
    const r = solveForParam(oneWayAnova, "n", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(43.6);
    expect(r.value!).toBeLessThan(45.6);
  });

  it("k = 2 agrees with the two-sided two-sample t-test (F = T²)", () => {
    for (const n of [10, 30, 100]) {
      for (const d of [0.2, 0.5, 0.8]) {
        const viaF = oneWayAnova.power({ k: 2, n, f: d / 2, alpha: 0.05 });
        const viaT = twoSampleT.power({
          n1: n,
          ratio: 1,
          d,
          alpha: 0.05,
          tails: 2,
        });
        expect(Math.abs(viaF - viaT)).toBeLessThan(1e-6);
      }
    }
  });

  it("power at the null (f → 0) is alpha", () => {
    expect(oneWayAnova.power({ ...base, f: 1e-9 })).toBeCloseTo(0.05, 5);
  });

  it("round-trips: solve f, plug back", () => {
    const r = solveForParam(oneWayAnova, "f", 0.9, base);
    expect(r.value).not.toBeNull();
    expect(oneWayAnova.power({ ...base, f: r.value! })).toBeCloseTo(0.9, 6);
  });

  it("is monotone in n and f", () => {
    let prev = 0;
    for (const n of [5, 10, 20, 40, 80]) {
      const p = oneWayAnova.power({ ...base, n });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const f of [0.1, 0.2, 0.35, 0.5]) {
      const p = oneWayAnova.power({ ...base, f });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("stays fast and finite at large noncentrality", () => {
    const p = oneWayAnova.power({ k: 6, n: 5000, f: 0.8, alpha: 0.05 });
    expect(p).toBeGreaterThan(0.999);
    expect(p).toBeLessThanOrEqual(1);
  });
});
