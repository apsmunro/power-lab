/**
 * Internal-consistency tests for the distribution code.
 * Tolerances: central-t agreement 1e-9 (two independent code paths
 * must match); known normal/t values 1e-6.
 */

import { describe, it, expect } from "vitest";
import { normCdf } from "./special";
import { tCdf, tQuantile, noncentralTSF } from "./distributions";

describe("normCdf", () => {
  it("matches known values", () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 9);
    expect(normCdf(1.959964)).toBeCloseTo(0.975, 6);
    expect(normCdf(-1.644854)).toBeCloseTo(0.05, 6);
    expect(normCdf(2.575829)).toBeCloseTo(0.995, 6);
  });
});

describe("tCdf / tQuantile", () => {
  it("matches known critical values (R: qt)", () => {
    // qt(0.975, df) for df = 1, 10, 30, 120
    expect(tQuantile(0.975, 1)).toBeCloseTo(12.7062, 3);
    expect(tQuantile(0.975, 10)).toBeCloseTo(2.228139, 5);
    expect(tQuantile(0.975, 30)).toBeCloseTo(2.042272, 5);
    expect(tQuantile(0.975, 120)).toBeCloseTo(1.979930, 5);
    expect(tQuantile(0.95, 58)).toBeCloseTo(1.671553, 5);
  });

  it("round-trips quantile → cdf", () => {
    for (const df of [2, 7, 23, 100]) {
      for (const p of [0.6, 0.9, 0.975, 0.999]) {
        expect(tCdf(tQuantile(p, df), df)).toBeCloseTo(p, 9);
      }
    }
  });
});

describe("noncentralTSF", () => {
  it("agrees with the central t when delta = 0 (independent code paths)", () => {
    for (const df of [1, 2, 5, 30, 200, 1000]) {
      for (const c of [-3, -1, 0, 0.5, 2, 4]) {
        const viaIntegral = noncentralTSF(c, df, 0);
        const viaIncBeta = 1 - tCdf(c, df);
        expect(Math.abs(viaIntegral - viaIncBeta)).toBeLessThan(1e-9);
      }
    }
  });

  it("approaches the normal for large df", () => {
    // T → Z + delta as df → ∞, so P(T > c) → Φ(delta − c)
    const p = noncentralTSF(1.96, 100000, 2.8);
    expect(p).toBeCloseTo(normCdf(2.8 - 1.96), 4);
  });

  it("is monotone in delta", () => {
    let prev = 0;
    for (const delta of [0, 0.5, 1, 2, 3]) {
      const p = noncentralTSF(2, 20, delta);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });
});
