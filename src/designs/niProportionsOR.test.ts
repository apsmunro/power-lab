/**
 * Validation of non-inferiority with an odds-ratio margin.
 *
 * External anchor (hand-derivable, closed-form normal): p1 = 0.6,
 * true OR = 1 (so p2 = 0.6), margin M = 0.7, one-sided α = 0.025,
 * 80% power. SE² = (1/(n·0.24))·2 = 8.3333/n, and
 *   n = (z.975 + z.80)² · 8.3333 / ln(1/0.7)²
 *     = 7.8489 · 8.3333 / 0.12722 ≈ 514.1 per group.
 */

import { describe, it, expect } from "vitest";
import { niProportionsOR } from "./niProportionsOR";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 200,
  ratio: 1,
  p1: 0.6,
  or: 1,
  margin: 0.7,
  alpha: 0.025,
};

describe("non-inferiority (odds ratio) power", () => {
  it("reproduces the hand-derived case: n ≈ 514 per group for 80%", () => {
    const r = solveForParam(niProportionsOR, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(512);
    expect(r.value!).toBeLessThan(517);
  });

  it("power at n = 514 is ~80%", () => {
    const p = niProportionsOR.power({ ...base, n1: 514.14 });
    expect(p).toBeCloseTo(0.8, 3);
  });

  it("power is alpha when the true OR sits on the margin", () => {
    const p = niProportionsOR.power({ ...base, or: 0.7 });
    expect(p).toBeCloseTo(0.025, 3);
  });

  it("is monotone in n", () => {
    let prev = 0;
    for (const n1 of [100, 200, 400, 800]) {
      const p = niProportionsOR.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("a stricter margin (closer to 1) lowers power", () => {
    const generous = niProportionsOR.power({ ...base, margin: 0.6 });
    const strict = niProportionsOR.power({ ...base, margin: 0.85 });
    expect(strict).toBeLessThan(generous);
  });

  it("a truly better intervention (OR > 1) raises power", () => {
    const identical = niProportionsOR.power(base);
    const better = niProportionsOR.power({ ...base, or: 1.2 });
    expect(better).toBeGreaterThan(identical);
  });

  it("solves the supportable margin and round-trips", () => {
    const r = solveForParam(niProportionsOR, "margin", 0.8, {
      ...base,
      n1: 300,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(0);
    expect(r.value!).toBeLessThan(1);
    expect(
      niProportionsOR.power({ ...base, n1: 300, margin: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });

  it("power depends on the control rate, not just the OR", () => {
    // Same margin and true OR; rarer successes carry less information
    // per participant on the odds scale near the extremes.
    const mid = niProportionsOR.power({ ...base, p1: 0.5 });
    const extreme = niProportionsOR.power({ ...base, p1: 0.95 });
    expect(mid).not.toBeCloseTo(extreme, 2);
  });
});
