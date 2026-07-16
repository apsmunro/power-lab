/**
 * Validation of the raw-units parameterization of non-inferiority
 * means. The engine is the validated standardized design; what needs
 * proving is the (Δ, m, σ) → (Δ/σ, m/σ) conversion and unit
 * invariance. External anchor: with Δ = 0, m/σ = 0.3, one-sided
 * α = 0.025, 80% power, the normal approximation gives
 * n = (z.975 + z.80)²·2σ²/m² = 7.849·2/0.09 ≈ 174.4 per group;
 * the noncentral t adds about one participant.
 */

import { describe, it, expect } from "vitest";
import { niMeansRaw } from "./niMeansRaw";
import { niMeans } from "./niMeans";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 100,
  ratio: 1,
  diff: 0,
  margin: 3,
  sd: 10,
  alpha: 0.025,
};

describe("non-inferiority (means ± SD) power", () => {
  it("agrees exactly with the standardized design after scaling", () => {
    for (const diff of [-2, 0, 1.5]) {
      for (const margin of [1, 3, 6]) {
        for (const sd of [5, 10, 20]) {
          const a = niMeansRaw.power({ ...base, diff, margin, sd });
          const b = niMeans.power({
            ...base,
            diff: diff / sd,
            margin: margin / sd,
          });
          expect(a).toBeCloseTo(b, 12);
        }
      }
    }
  });

  it("only ratios to σ matter (unit invariance)", () => {
    const mmHg = niMeansRaw.power({ ...base, diff: -1, margin: 3, sd: 10 });
    const rescaled = niMeansRaw.power({
      ...base,
      diff: -0.1,
      margin: 0.3,
      sd: 1,
    });
    expect(mmHg).toBeCloseTo(rescaled, 12);
  });

  it("solves n ≈ 175 per group for 80% at Δ = 0, m/σ = 0.3", () => {
    const r = solveForParam(niMeansRaw, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(173);
    expect(r.value!).toBeLessThan(178);
  });

  it("a truly worse intervention needs more participants", () => {
    const identical = solveForParam(niMeansRaw, "n1", 0.8, base).value!;
    const worse = solveForParam(niMeansRaw, "n1", 0.8, {
      ...base,
      diff: -1,
    }).value!;
    expect(worse).toBeGreaterThan(identical * 1.5);
  });

  it("solves the detectable margin in outcome units and round-trips", () => {
    const r = solveForParam(niMeansRaw, "margin", 0.8, { ...base, n1: 175 });
    expect(r.value).not.toBeNull();
    // n = 175 supports m/σ ≈ 0.3, i.e. m ≈ 3 at σ = 10.
    expect(r.value!).toBeGreaterThan(2.85);
    expect(r.value!).toBeLessThan(3.15);
    expect(
      niMeansRaw.power({ ...base, n1: 175, margin: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });
});
