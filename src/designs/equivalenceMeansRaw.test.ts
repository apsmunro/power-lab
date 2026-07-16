/**
 * Validation of the raw-units parameterization of equivalence (TOST)
 * means. The engine is the validated standardized design; what needs
 * proving is the (Δ, m, σ) → (Δ/σ, m/σ) conversion and unit
 * invariance. External anchor: with Δ = 0, m/σ = 0.3, α = 0.05 per
 * one-sided test, 80% power, the normal approximation gives
 * n = 2(z.95 + z.90)²σ²/m² = 2·8.5645/0.09 ≈ 190.3 per group; the
 * exact joint noncentral t adds one or two.
 */

import { describe, it, expect } from "vitest";
import { equivalenceMeansRaw } from "./equivalenceMeansRaw";
import { equivalenceMeans } from "./equivalenceMeans";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 100,
  ratio: 1,
  diff: 0,
  margin: 3,
  sd: 10,
  alpha: 0.05,
};

describe("equivalence (means ± SD) power", () => {
  it("agrees exactly with the standardized design after scaling", () => {
    for (const diff of [-1, 0, 1]) {
      for (const margin of [1.5, 3, 6]) {
        for (const sd of [5, 10, 20]) {
          const a = equivalenceMeansRaw.power({ ...base, diff, margin, sd });
          const b = equivalenceMeans.power({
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
    const a = equivalenceMeansRaw.power({ ...base, diff: 1, margin: 3, sd: 10 });
    const b = equivalenceMeansRaw.power({
      ...base,
      diff: 0.1,
      margin: 0.3,
      sd: 1,
    });
    expect(a).toBeCloseTo(b, 12);
  });

  it("solves n ≈ 192 per group for 80% at Δ = 0, m/σ = 0.3", () => {
    const r = solveForParam(equivalenceMeansRaw, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(189);
    expect(r.value!).toBeLessThan(195);
  });

  it("equivalence is harder than non-inferiority at the same margin", () => {
    // Same margin and σ; NI at α = 0.05 one-sided vs TOST at α = 0.05
    // per side. TOST must need more participants (both flanks).
    const p = equivalenceMeansRaw.power({ ...base, n1: 150 });
    expect(p).toBeLessThan(0.8);
  });

  it("below the TOST minimum n, power is ~zero even for identical treatments", () => {
    // With m/σ = 0.3 and α = 0.05, a 90% CI cannot fit inside
    // (−m, m) at n = 20 per group.
    const p = equivalenceMeansRaw.power({ ...base, n1: 20 });
    expect(p).toBeLessThan(0.01);
  });

  it("solves the detectable margin in outcome units and round-trips", () => {
    const r = solveForParam(equivalenceMeansRaw, "margin", 0.8, {
      ...base,
      n1: 192,
    });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(2.85);
    expect(r.value!).toBeLessThan(3.15);
    expect(
      equivalenceMeansRaw.power({ ...base, n1: 192, margin: r.value! }),
    ).toBeCloseTo(0.8, 6);
  });
});
