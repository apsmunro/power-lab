/**
 * Validation of the two-proportions design.
 *
 * External reference (tolerance ±0.01 on power, ±1.5 on continuous n):
 * the classic textbook case p1 = 0.4 vs p2 = 0.6, α = 0.05 two-sided,
 * 80% power → n = 97 per group (Fleiss/pooled formula; derivable by
 * hand: n = (z.975·√(2·p̄q̄) + z.80·√(p1q1 + p2q2))² / Δ² = 96.9).
 */

import { describe, it, expect } from "vitest";
import { twoProportions } from "./twoProportions";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 100,
  ratio: 1,
  p1: 0.4,
  p2: 0.6,
  alpha: 0.05,
  tails: 2,
  cc: 0,
};

describe("two proportions power", () => {
  it("p1=0.4 vs p2=0.6 at n=97/group → ~80% (Fleiss)", () => {
    const p = twoProportions.power({ ...base, n1: 97 });
    expect(p).toBeGreaterThan(0.79);
    expect(p).toBeLessThan(0.81);
  });

  it("solves n ≈ 97 for 80% power", () => {
    const r = solveForParam(twoProportions, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(95.5);
    expect(r.value!).toBeLessThan(98.5);
  });

  it("power at the null (p2 → p1) is alpha", () => {
    const p = twoProportions.power({ ...base, p2: 0.4 });
    expect(p).toBeCloseTo(0.05, 3);
  });

  it("continuity correction lowers power", () => {
    const withCc = twoProportions.power({ ...base, cc: 1 });
    expect(withCc).toBeLessThan(twoProportions.power(base));
  });

  it("is symmetric in swapping the two rates (equal allocation)", () => {
    const a = twoProportions.power(base);
    const b = twoProportions.power({ ...base, p1: 0.6, p2: 0.4 });
    expect(a).toBeCloseTo(b, 10);
  });

  it("is monotone in n", () => {
    let prev = 0;
    for (const n1 of [20, 40, 80, 160]) {
      const p = twoProportions.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("round-trips: solve n, plug back", () => {
    for (const target of [0.6, 0.8, 0.9]) {
      const r = solveForParam(twoProportions, "n1", target, base);
      expect(r.value).not.toBeNull();
      expect(twoProportions.power({ ...base, n1: r.value! })).toBeCloseTo(
        target,
        6,
      );
    }
  });
});
