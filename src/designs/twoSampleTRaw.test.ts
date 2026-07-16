/**
 * Validation of the raw-units parameterization of the two-sample t.
 *
 * The engine is the validated two-sample t design; what needs proving
 * is the Δ/σ conversion and unit invariance. External anchor: Δ = 5,
 * σ = 10 is d = 0.5, the classic pwr::pwr.t.test case (80% power,
 * two-sided α = 0.05 → n = 63.77 per group).
 */

import { describe, it, expect } from "vitest";
import { twoSampleTRaw } from "./twoSampleTRaw";
import { twoSampleT } from "./twoSampleT";
import { solveForParam } from "../lib/solve";
import { makeRng } from "../lib/rng";

const base = {
  n1: 30,
  ratio: 1,
  delta: 5,
  sd: 10,
  alpha: 0.05,
  tails: 2,
};

describe("two-sample t (means ± SD) power", () => {
  it("agrees exactly with the Cohen's-d design at d = Δ/σ", () => {
    for (const delta of [1, 2.5, 5, 12]) {
      for (const sd of [4, 10, 25]) {
        const a = twoSampleTRaw.power({ ...base, delta, sd });
        const b = twoSampleT.power({ ...base, d: delta / sd });
        expect(a).toBeCloseTo(b, 12);
      }
    }
  });

  it("only the ratio Δ/σ matters (unit invariance)", () => {
    const mmHg = twoSampleTRaw.power({ ...base, delta: 5, sd: 10 });
    const rescaled = twoSampleTRaw.power({ ...base, delta: 0.5, sd: 1 });
    expect(mmHg).toBeCloseTo(rescaled, 12);
  });

  it("solves n ≈ 64 per group for 80% at Δ = 5, σ = 10 (pwr: 63.77)", () => {
    const r = solveForParam(twoSampleTRaw, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(62.5);
    expect(r.value!).toBeLessThan(65);
  });

  it("power at Δ = 0 is alpha", () => {
    const p = twoSampleTRaw.power({ ...base, delta: 0 });
    expect(p).toBeCloseTo(0.05, 3);
  });

  it("solves the detectable Δ in outcome units and round-trips", () => {
    const r = solveForParam(twoSampleTRaw, "delta", 0.8, {
      ...base,
      n1: 64,
    });
    expect(r.value).not.toBeNull();
    // n = 64/group detects d ≈ 0.4994, i.e. Δ ≈ 4.99 at σ = 10.
    expect(r.value!).toBeGreaterThan(4.8);
    expect(r.value!).toBeLessThan(5.2);
    expect(
      twoSampleTRaw.power({ ...base, n1: 64, delta: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });

  it("simulation reproduces the analytic answer", () => {
    const values = { ...base, n1: 40 };
    const analytic = twoSampleTRaw.power(values);
    const rng = makeRng(1959);
    const runs = 20000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (twoSampleTRaw.simulate!(values, rng)) rejects++;
    }
    const estimate = rejects / runs;
    const mcErr = 3 * Math.sqrt((analytic * (1 - analytic)) / runs);
    expect(Math.abs(estimate - analytic)).toBeLessThan(mcErr + 0.002);
  });
});
