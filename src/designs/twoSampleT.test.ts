/**
 * Validation of the two-sample t-test design.
 *
 * External references (tolerance ±0.002 on power, ±0.6 on continuous n):
 * - R pwr::pwr.t.test: n = 64/group at d = 0.5 gives power 0.8015;
 *   solving for n at 80% power gives n = 63.77 (d = 0.5) and
 *   n = 25.52 (d = 0.8). Cohen (1988) tables: d = 0.2 needs ~393/group.
 * - Large-sample sanity: t-based power must converge to the normal
 *   approximation Φ(ncp − z[1−α/2]).
 *
 * Plus property tests: solving for any parameter and plugging the
 * solution back must recover the target power (the round trip is the
 * guarantee behind every "flipped" calculation in the app).
 */

import { describe, it, expect } from "vitest";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";
import { normCdf } from "../lib/special";
import { makeRng } from "../lib/rng";

const base = { n1: 30, ratio: 1, d: 0.5, alpha: 0.05, tails: 2 };

describe("two-sample t power: external references", () => {
  it("d=0.5, n=64/group, alpha=.05 two-sided → 0.8015 (pwr.t.test)", () => {
    const p = twoSampleT.power({ ...base, n1: 64 });
    expect(p).toBeCloseTo(0.8015, 3);
  });

  it("solves n = 63.77 for 80% power at d = 0.5 (pwr.t.test)", () => {
    const r = solveForParam(twoSampleT, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(63.2);
    expect(r.value!).toBeLessThan(64.3);
  });

  it("solves n ≈ 25.5 for 80% power at d = 0.8 (pwr.t.test)", () => {
    const r = solveForParam(twoSampleT, "n1", 0.8, { ...base, d: 0.8 });
    expect(r.value!).toBeGreaterThan(25.0);
    expect(r.value!).toBeLessThan(26.1);
  });

  it("solves n ≈ 393 for 80% power at d = 0.2 (Cohen 1988)", () => {
    const r = solveForParam(twoSampleT, "n1", 0.8, { ...base, d: 0.2 });
    expect(r.value!).toBeGreaterThan(392);
    expect(r.value!).toBeLessThan(395);
  });

  it("converges to the normal approximation for large n", () => {
    const n = 2000;
    const d = 0.1;
    const ncp = d * Math.sqrt(n / 2);
    const z = 1.959964;
    const normal = normCdf(ncp - z) + normCdf(-ncp - z);
    const p = twoSampleT.power({ ...base, n1: n, d });
    expect(Math.abs(p - normal)).toBeLessThan(0.002);
  });
});

describe("two-sample t power: properties", () => {
  it("round-trips: solve n for target power, plug back in", () => {
    for (const target of [0.5, 0.8, 0.9, 0.95]) {
      for (const d of [0.2, 0.5, 1.0]) {
        const fixed = { ...base, d, ratio: 1.5 };
        const r = solveForParam(twoSampleT, "n1", target, fixed);
        expect(r.value).not.toBeNull();
        const back = twoSampleT.power({ ...fixed, n1: r.value! });
        expect(back).toBeCloseTo(target, 6);
      }
    }
  });

  it("round-trips: solve d for target power, plug back in", () => {
    const fixed = { ...base, n1: 50 };
    const r = solveForParam(twoSampleT, "d", 0.9, fixed);
    expect(r.value).not.toBeNull();
    const back = twoSampleT.power({ ...fixed, d: r.value! });
    expect(back).toBeCloseTo(0.9, 6);
  });

  it("is monotone increasing in n and d", () => {
    let prev = 0;
    for (const n1 of [10, 20, 40, 80, 160]) {
      const p = twoSampleT.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const d of [0.1, 0.3, 0.6, 1.0]) {
      const p = twoSampleT.power({ ...base, d });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("one-sided beats two-sided at the same alpha (positive effect)", () => {
    const two = twoSampleT.power(base);
    const one = twoSampleT.power({ ...base, tails: 1 });
    expect(one).toBeGreaterThan(two);
  });

  it("equal allocation is most efficient at fixed total N", () => {
    // total 120: 60/60 vs 40/80 (ratio 2) vs 80/40 (ratio 0.5)
    const equal = twoSampleT.power({ ...base, n1: 60, ratio: 1 });
    const skewed = twoSampleT.power({ ...base, n1: 40, ratio: 2 });
    const skewed2 = twoSampleT.power({ ...base, n1: 80, ratio: 0.5 });
    expect(equal).toBeGreaterThan(skewed);
    expect(equal).toBeGreaterThan(skewed2);
  });

  it("power at the null (d → 0) is alpha", () => {
    const p = twoSampleT.power({ ...base, d: 0.0000001 });
    expect(p).toBeCloseTo(0.05, 4);
  });

  it("20,000 simulated trials reproduce the analytic power", () => {
    const values = { ...base, n1: 40, ratio: 1.5 };
    const analytic = twoSampleT.power(values);
    const rng = makeRng(1959);
    const runs = 20000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (twoSampleT.simulate!(values, rng)) rejects++;
    }
    const estimate = rejects / runs;
    const mcErr = 3 * Math.sqrt((analytic * (1 - analytic)) / runs);
    expect(Math.abs(estimate - analytic)).toBeLessThan(mcErr + 0.002);
  });
});
