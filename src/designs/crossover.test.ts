/**
 * Validation of the 2×2 crossover design.
 *
 * Anchors:
 * - Identity with the two-sample t engine: the difference analysis is
 *   a parallel-group t-test with effect d·√2/√(1−ρ), so the two
 *   engines must agree to machine precision.
 * - Monte Carlo: 20,000 simulated trials (subject-level data with a
 *   0.25 SD period effect baked in) must reproduce the analytic power
 *   within Monte Carlo error (~±1%). This also proves the analysis
 *   removes period effects.
 * - The textbook efficiency claim: at ρ = 0.5 a crossover needs about
 *   a quarter of the parallel-trial sample size.
 */

import { describe, it, expect } from "vitest";
import { crossover } from "./crossover";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";
import { makeRng } from "../lib/rng";

const base = { n: 15, d: 0.5, rho: 0.6, alpha: 0.05, tails: 2 };

describe("crossover power", () => {
  it("equals the two-sample t engine at the inflated effect size", () => {
    for (const n of [8, 20, 60]) {
      for (const rho of [0, 0.5, 0.8]) {
        const viaCrossover = crossover.power({ ...base, n, rho });
        const viaT = twoSampleT.power({
          n1: n,
          ratio: 1,
          d: (base.d * Math.SQRT2) / Math.sqrt(1 - rho),
          alpha: 0.05,
          tails: 2,
        });
        expect(Math.abs(viaCrossover - viaT)).toBeLessThan(1e-12);
      }
    }
  });

  it("simulation reproduces the analytic answer despite a period effect", () => {
    const values = { ...base, n: 20 };
    const analytic = crossover.power(values);
    const rng = makeRng(1959);
    const runs = 20000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (crossover.simulate!(values, rng)) rejects++;
    }
    const estimate = rejects / runs;
    const mcErr = 3 * Math.sqrt((analytic * (1 - analytic)) / runs);
    expect(Math.abs(estimate - analytic)).toBeLessThan(mcErr + 0.002);
  });

  it("simulation holds the type I error at the null", () => {
    const values = { ...base, d: 0, n: 25 };
    const rng = makeRng(7);
    const runs = 20000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (crossover.simulate!(values, rng)) rejects++;
    }
    expect(rejects / runs).toBeGreaterThan(0.04);
    expect(rejects / runs).toBeLessThan(0.06);
  });

  it("needs ~a quarter of the parallel-trial N at rho = 0.5", () => {
    const cross = solveForParam(crossover, "n", 0.8, { ...base, rho: 0.5 });
    const parallel = solveForParam(twoSampleT, "n1", 0.8, {
      n1: 30,
      ratio: 1,
      d: 0.5,
      alpha: 0.05,
      tails: 2,
    });
    const totalCross = 2 * cross.value!;
    const totalParallel = 2 * parallel.value!;
    expect(totalCross / totalParallel).toBeGreaterThan(0.2);
    expect(totalCross / totalParallel).toBeLessThan(0.32);
  });

  it("higher within-subject correlation means fewer subjects", () => {
    let prev = Infinity;
    for (const rho of [0, 0.3, 0.6, 0.9]) {
      const r = solveForParam(crossover, "n", 0.8, { ...base, rho });
      expect(r.value!).toBeLessThan(prev);
      prev = r.value!;
    }
  });

  it("round-trips: solve n and d, plug back", () => {
    const rn = solveForParam(crossover, "n", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(crossover.power({ ...base, n: rn.value! })).toBeCloseTo(0.9, 6);
    const rd = solveForParam(crossover, "d", 0.9, base);
    expect(crossover.power({ ...base, d: rd.value! })).toBeCloseTo(0.9, 6);
  });
});
