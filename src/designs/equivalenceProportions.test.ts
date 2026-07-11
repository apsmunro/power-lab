/**
 * Validation of the equivalence (rates, TOST) design.
 *
 * Anchors:
 * - Hand-derivable sample size: at p1 = p2 = 0.9, δ = 0.05, α = 0.05,
 *   power = 2Φ(δ/SE − z[0.95]) − 1 with SE = √(0.18/n), so 80% power
 *   needs δ/SE = z[0.95] + z[0.90] = 2.9264, i.e. n ≈ 617 per group.
 * - Joint ⊂ marginal: TOST power can never exceed the one-sided
 *   non-inferiority power at the same margin (checked against the
 *   independently validated Blackwelder engine).
 * - Exact symmetry in the two groups (equal allocation), power ≤ α
 *   when the truth sits on the margin, and a hard zero below the
 *   minimum feasible n (the CI cannot fit inside ±δ).
 */

import { describe, it, expect } from "vitest";
import { equivalenceProportions } from "./equivalenceProportions";
import { niProportions } from "./niProportions";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 400,
  ratio: 1,
  p1: 0.9,
  p2: 0.9,
  margin: 0.05,
  alpha: 0.05,
};

describe("equivalence (rates, TOST) power", () => {
  it("solves n ≈ 617/group for 80% power at p = 0.9, δ = 0.05", () => {
    const r = solveForParam(equivalenceProportions, "n1", 0.8, base);
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(615);
    expect(r.value!).toBeLessThan(618);
  });

  it("gives ~80% power at the hand-computed n = 617", () => {
    const p = equivalenceProportions.power({ ...base, n1: 617 });
    expect(Math.abs(p - 0.8)).toBeLessThan(0.005);
  });

  it("never exceeds one-sided non-inferiority power at the same margin", () => {
    for (const n1 of [100, 400, 1000]) {
      for (const p2 of [0.9, 0.88]) {
        const tost = equivalenceProportions.power({ ...base, n1, p2 });
        const ni = niProportions.power({ ...base, n1, p2 });
        expect(tost).toBeLessThanOrEqual(ni + 1e-12);
      }
    }
  });

  it("is symmetric in the two groups under equal allocation", () => {
    const a = equivalenceProportions.power({ ...base, p1: 0.85, p2: 0.9 });
    const b = equivalenceProportions.power({ ...base, p1: 0.9, p2: 0.85 });
    expect(a).toBeCloseTo(b, 12);
  });

  it("is decreasing in the true rate difference", () => {
    let prev = 1;
    for (const p2 of [0.9, 0.89, 0.88, 0.87]) {
      const p = equivalenceProportions.power({ ...base, n1: 1000, p2 });
      expect(p).toBeLessThan(prev + 1e-12);
      prev = p;
    }
  });

  it("stays at or below alpha when the truth sits on the margin", () => {
    const p = equivalenceProportions.power({ ...base, n1: 2000, p2: 0.85 });
    expect(p).toBeLessThan(0.05 + 0.005);
  });

  it("is exactly zero below the minimum feasible n", () => {
    // n = 5/group: the 90% CI cannot fit inside ±0.05.
    expect(equivalenceProportions.power({ ...base, n1: 5 })).toBe(0);
  });

  it("round-trips: solve n and margin, plug back", () => {
    const rn = solveForParam(equivalenceProportions, "n1", 0.9, base);
    expect(rn.value).not.toBeNull();
    expect(
      equivalenceProportions.power({ ...base, n1: rn.value! }),
    ).toBeCloseTo(0.9, 6);
    const rm = solveForParam(equivalenceProportions, "margin", 0.9, base);
    expect(rm.value).not.toBeNull();
    expect(
      equivalenceProportions.power({ ...base, margin: rm.value! }),
    ).toBeCloseTo(0.9, 6);
  });
});
