/**
 * Validation of equivalence (TOST) with an odds-ratio margin.
 *
 * External anchor (hand-derivable, closed-form normal): p1 = 0.6,
 * true OR = 1 (so p2 = 0.6), margin M = 1.5, α = 0.05 per one-sided
 * test, 80% power. With the truth centered, power = 2Φ(ln M/SE − z.95)
 * − 1, so ln M/SE = z.95 + z.90 = 2.9264, SE² = 0.0191972 = 8.3333/n,
 * n ≈ 434.1 per group.
 */

import { describe, it, expect } from "vitest";
import { equivalenceProportionsOR } from "./equivalenceProportionsOR";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 400,
  ratio: 1,
  p1: 0.6,
  or: 1,
  margin: 1.5,
  alpha: 0.05,
};

describe("equivalence (odds ratio) power", () => {
  it("reproduces the hand-derived case: n ≈ 434 per group for 80%", () => {
    const r = solveForParam(equivalenceProportionsOR, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(432);
    expect(r.value!).toBeLessThan(437);
  });

  it("power at n = 434 is ~80%", () => {
    const p = equivalenceProportionsOR.power({ ...base, n1: 434.1 });
    expect(p).toBeCloseTo(0.8, 3);
  });

  it("below the TOST minimum n, power is exactly zero", () => {
    const p = equivalenceProportionsOR.power({ ...base, n1: 20 });
    expect(p).toBe(0);
  });

  it("power approaches alpha when the true OR sits on the margin (large n)", () => {
    const p = equivalenceProportionsOR.power({
      ...base,
      or: 1.5,
      n1: 50000,
    });
    expect(p).toBeCloseTo(0.05, 3);
  });

  it("is symmetric in OR vs 1/OR at p1 = 0.5", () => {
    // At p1 = 0.5 the implied p2 for OR and 1/OR are mirror images,
    // so the information and the TOST geometry are identical.
    const a = equivalenceProportionsOR.power({ ...base, p1: 0.5, or: 1.2 });
    const b = equivalenceProportionsOR.power({
      ...base,
      p1: 0.5,
      or: 1 / 1.2,
    });
    expect(a).toBeCloseTo(b, 10);
  });

  it("equivalence needs more than the matching non-inferiority design", () => {
    // Same margin strength (M vs 1/M) and per-test alpha: defending
    // both flanks cannot be easier than defending one.
    const p = equivalenceProportionsOR.power({ ...base, n1: 300 });
    expect(p).toBeLessThan(0.8);
  });

  it("is monotone in n", () => {
    let prev = 0;
    for (const n1 of [150, 300, 600, 1200]) {
      const p = equivalenceProportionsOR.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("solves the supportable margin above 1 and round-trips", () => {
    const r = solveForParam(equivalenceProportionsOR, "margin", 0.8, {
      ...base,
      n1: 600,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(1);
    expect(
      equivalenceProportionsOR.power({ ...base, n1: 600, margin: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });
});
