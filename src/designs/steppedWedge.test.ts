/**
 * Validation of the stepped-wedge design.
 *
 * Anchors:
 * - Derivation check: the Hussey–Hughes closed-form Var(θ̂) must equal
 *   the explicit GLS (X'V⁻¹X)⁻¹ variance to 1e-9 across
 *   configurations. Two independent routes to the same quantity.
 * - Monte Carlo: 12,000 simulated trials (cluster-period means with a
 *   secular time trend baked in, analysed by the actual GLS) must
 *   reproduce the analytic power within Monte Carlo error.
 * - A design where every cluster crosses at once has treatment
 *   confounded with time and must fall back to alpha.
 */

import { describe, it, expect } from "vitest";
import {
  steppedWedge,
  hhVarTheta,
  glsVarTheta,
} from "./steppedWedge";
import { solveForParam } from "../lib/solve";
import { makeRng } from "../lib/rng";

const base = { steps: 4, g: 3, m: 15, d: 0.3, icc: 0.05, alpha: 0.05 };

describe("stepped wedge variance", () => {
  it("Hussey–Hughes closed form equals explicit GLS", () => {
    const configs = [
      base,
      { ...base, steps: 2, g: 6, m: 40, icc: 0.01 },
      { ...base, steps: 8, g: 1, m: 5, icc: 0.15 },
      { ...base, steps: 3, g: 10, m: 100, icc: 0 },
    ];
    for (const v of configs) {
      const hh = hhVarTheta(v);
      const gls = glsVarTheta(v);
      expect(Math.abs(hh - gls) / hh).toBeLessThan(1e-9);
    }
  });

  it("falls back to alpha when treatment is confounded with time", () => {
    // One step: every cluster crosses together, no within-period
    // contrast at all.
    const p = steppedWedge.power({ ...base, steps: 1 });
    expect(p).toBeCloseTo(0.05, 6);
  });
});

describe("stepped wedge power", () => {
  it("simulation (GLS analysis, time trend included) matches analytic power", () => {
    const analytic = steppedWedge.power(base);
    const rng = makeRng(1959);
    const runs = 12000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (steppedWedge.simulate!(base, rng)) rejects++;
    }
    const estimate = rejects / runs;
    const mcErr = 3 * Math.sqrt((analytic * (1 - analytic)) / runs);
    expect(Math.abs(estimate - analytic)).toBeLessThan(mcErr + 0.002);
  });

  it("simulation holds the type I error at the null", () => {
    const values = { ...base, d: 0 };
    const rng = makeRng(11);
    const runs = 12000;
    let rejects = 0;
    for (let i = 0; i < runs; i++) {
      if (steppedWedge.simulate!(values, rng)) rejects++;
    }
    expect(rejects / runs).toBeGreaterThan(0.04);
    expect(rejects / runs).toBeLessThan(0.06);
  });

  it("is monotone in clusters per step, cluster size, and effect", () => {
    let prev = 0;
    for (const g of [1, 2, 4, 8]) {
      const p = steppedWedge.power({ ...base, g });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const m of [5, 15, 50]) {
      const p = steppedWedge.power({ ...base, m });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const d of [0.1, 0.2, 0.4]) {
      const p = steppedWedge.power({ ...base, d });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });

  it("more steps beat fewer at the same total cluster count", () => {
    // 12 clusters either way; finer rollout gives more contrast.
    const coarse = steppedWedge.power({ ...base, steps: 2, g: 6 });
    const fine = steppedWedge.power({ ...base, steps: 6, g: 2 });
    expect(fine).toBeGreaterThan(coarse);
  });

  it("round-trips: solve clusters per step and effect, plug back", () => {
    const rg = solveForParam(steppedWedge, "g", 0.9, base);
    expect(rg.value).not.toBeNull();
    expect(steppedWedge.power({ ...base, g: rg.value! })).toBeCloseTo(0.9, 6);
    const rd = solveForParam(steppedWedge, "d", 0.9, base);
    expect(steppedWedge.power({ ...base, d: rd.value! })).toBeCloseTo(0.9, 6);
  });
});
