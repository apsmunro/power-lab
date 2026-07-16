/**
 * Validation of the odds-ratio parameterization of two proportions.
 *
 * The engine is the validated two-proportions design; what needs
 * proving here is the OR → p2 conversion and the solve conventions.
 * External anchor: p1 = 0.4 vs p2 = 0.6 is OR = (0.6/0.4)/(0.4/0.6)
 * = 2.25, so the classic Fleiss case (80% power → n = 97 per group)
 * must reproduce exactly through the OR interface.
 */

import { describe, it, expect } from "vitest";
import { twoProportionsOR, orToP2 } from "./twoProportionsOR";
import { twoProportions } from "./twoProportions";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 100,
  ratio: 1,
  p1: 0.4,
  or: 2.25,
  alpha: 0.05,
  tails: 2,
  cc: 0,
};

describe("orToP2", () => {
  it("recovers p2 = 0.6 from p1 = 0.4, OR = 2.25", () => {
    expect(orToP2(0.4, 2.25)).toBeCloseTo(0.6, 12);
  });

  it("OR = 1 leaves the rate unchanged", () => {
    for (const p1 of [0.05, 0.2, 0.5, 0.8]) {
      expect(orToP2(p1, 1)).toBeCloseTo(p1, 12);
    }
  });

  it("stays inside (0, 1) at extremes", () => {
    expect(orToP2(0.99, 10)).toBeLessThan(1);
    expect(orToP2(0.01, 0.1)).toBeGreaterThan(0);
  });
});

describe("two proportions (odds ratio) power", () => {
  it("agrees exactly with the two-proportions design after conversion", () => {
    for (const p1 of [0.1, 0.3, 0.5, 0.7]) {
      for (const or of [0.25, 0.5, 1.5, 2, 4]) {
        const a = twoProportionsOR.power({ ...base, p1, or });
        const b = twoProportions.power({
          ...base,
          p1,
          p2: orToP2(p1, or),
        });
        expect(a).toBeCloseTo(b, 12);
      }
    }
  });

  it("reproduces the Fleiss case: OR = 2.25 at p1 = 0.4, n = 97 → ~80%", () => {
    const p = twoProportionsOR.power({ ...base, n1: 97 });
    expect(p).toBeGreaterThan(0.79);
    expect(p).toBeLessThan(0.81);
  });

  it("solves n ≈ 97 for 80% power", () => {
    const r = solveForParam(twoProportionsOR, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(95.5);
    expect(r.value!).toBeLessThan(98.5);
  });

  it("power at the null (OR = 1) is alpha", () => {
    const p = twoProportionsOR.power({ ...base, or: 1 });
    expect(p).toBeCloseTo(0.05, 3);
  });

  it("protective effects mirror harmful ones (equal allocation)", () => {
    // Baseline 0.4 with OR is the same trial as baseline p2 with 1/OR,
    // groups relabeled; the test is symmetric under equal allocation.
    const a = twoProportionsOR.power(base);
    const b = twoProportionsOR.power({
      ...base,
      p1: orToP2(0.4, 2.25),
      or: 1 / 2.25,
    });
    expect(a).toBeCloseTo(b, 10);
  });

  it("is monotone in OR above 1", () => {
    let prev = 0;
    for (const or of [1.2, 1.5, 2, 3, 5]) {
      const p = twoProportionsOR.power({ ...base, or });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("solves the detectable OR above 1 and round-trips", () => {
    const r = solveForParam(twoProportionsOR, "or", 0.8, {
      ...base,
      or: 2,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(1);
    expect(
      twoProportionsOR.power({ ...base, or: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });
});
