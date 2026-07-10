/**
 * Validation of the time-to-event design.
 *
 * External references (hand-derivable Schoenfeld event counts):
 * total events E = (z[1−α/2] + z[power])² / (p·q·(log HR)²).
 * At 1:1 allocation, α = 0.05 two-sided:
 *   HR = 0.5, 90% power → E = 87.5 (the classic "88 events")
 *   HR = 0.7, 80% power → E = 246.9
 * With near-complete follow-up every participant has an event, so the
 * solved N must approach E. The event-probability formula is checked
 * against hand-computable special cases (tolerance stated per test).
 */

import { describe, it, expect } from "vitest";
import {
  survival,
  eventProb,
  eventProbWithDropout,
  expectedEvents,
} from "./survival";
import { solveForParam } from "../lib/solve";

const base = {
  n1: 150,
  ratio: 1,
  hr: 0.7,
  median1: 12,
  accrual: 24,
  followup: 12,
  dropout12: 0,
  alpha: 0.05,
  tails: 2,
};

// Everyone has an event: short accrual, follow-up many multiples of
// the median.
const complete = { ...base, median1: 12, accrual: 1, followup: 600 };

describe("event probability (exponential, uniform accrual)", () => {
  it("instant accrual reduces to 1 − e^(−λf): median 12, f = 12 → 0.5", () => {
    const lambda = Math.LN2 / 12;
    expect(eventProb(lambda, 1e-6, 12)).toBeCloseTo(0.5, 6);
  });

  it("no extra follow-up, accrual 24, median 12 → 0.4589 (by hand)", () => {
    // 1 − (1 − e^(−2ln2))/(2ln2) = 1 − 0.75/1.3863
    const lambda = Math.LN2 / 12;
    expect(eventProb(lambda, 24, 0)).toBeCloseTo(0.4589, 3);
  });

  it("expected events counts both arms with their own hazards", () => {
    const E = expectedEvents({ ...complete, n1: 100 });
    expect(E).toBeCloseTo(200, 1); // everyone events
  });
});

describe("time-to-event power (Schoenfeld)", () => {
  it("HR=0.5, 90% power, full follow-up → N/arm ≈ 43.7 (88 events)", () => {
    const r = solveForParam(survival, "n1", 0.9, { ...complete, hr: 0.5 });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(43.2);
    expect(r.value!).toBeLessThan(44.3);
  });

  it("HR=0.7, 80% power, full follow-up → N/arm ≈ 123.5 (247 events)", () => {
    const r = solveForParam(survival, "n1", 0.8, { ...complete, hr: 0.7 });
    expect(r.value).not.toBeNull();
    expect(r.value!).toBeGreaterThan(122.4);
    expect(r.value!).toBeLessThan(124.6);
  });

  it("power at HR = 1 is alpha", () => {
    expect(survival.power({ ...base, hr: 1 })).toBeCloseTo(0.05, 6);
  });

  it("is monotone in n, follow-up, and accrual; decreasing in HR", () => {
    let prev = 0;
    for (const n1 of [50, 100, 200, 400]) {
      const p = survival.power({ ...base, n1 });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const followup of [0, 6, 24, 60]) {
      const p = survival.power({ ...base, followup });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 0;
    for (const accrual of [6, 24, 60]) {
      const p = survival.power({ ...base, accrual });
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
    prev = 1;
    for (const hr of [0.5, 0.6, 0.7, 0.85]) {
      const p = survival.power({ ...base, hr });
      expect(p).toBeLessThan(prev);
      prev = p;
    }
  });

  it("round-trips: solve n and detectable HR, plug back", () => {
    const rn = solveForParam(survival, "n1", 0.85, base);
    expect(rn.value).not.toBeNull();
    expect(survival.power({ ...base, n1: rn.value! })).toBeCloseTo(0.85, 6);

    const rh = solveForParam(survival, "hr", 0.8, base);
    expect(rh.value).not.toBeNull();
    expect(survival.power({ ...base, hr: rh.value! })).toBeCloseTo(0.8, 6);
  });

  it("dropout thins events and demands more participants", () => {
    // Hand check: median 12 (λ = ln2/12), 30% dropout by 12 months
    // (λd = −ln(0.7)/12), instant accrual, f = 12:
    // P = λ/(λ+λd)·(1 − e^(−(λ+λd)·12)) = 0.6603·0.6500 = 0.4292.
    const lambda = Math.LN2 / 12;
    const ld = -Math.log(0.7) / 12;
    expect(eventProbWithDropout(lambda, ld, 1e-6, 12)).toBeCloseTo(
      0.4292,
      3,
    );

    // Zero dropout reduces to the plain formula.
    expect(eventProbWithDropout(lambda, 0, 24, 12)).toBeCloseTo(
      eventProb(lambda, 24, 12),
      12,
    );

    // Power falls monotonically with dropout, and required n rises.
    let prev = 1;
    for (const dropout12 of [0, 0.1, 0.2, 0.4]) {
      const p = survival.power({ ...base, dropout12 });
      expect(p).toBeLessThan(prev);
      prev = p;
    }
    const clean = solveForParam(survival, "n1", 0.8, base);
    const leaky = solveForParam(survival, "n1", 0.8, {
      ...base,
      dropout12: 0.2,
    });
    expect(leaky.value!).toBeGreaterThan(clean.value!);
  });

  it("longer follow-up means fewer participants for the same power", () => {
    const short = solveForParam(survival, "n1", 0.8, { ...base, followup: 6 });
    const long = solveForParam(survival, "n1", 0.8, { ...base, followup: 36 });
    expect(long.value!).toBeLessThan(short.value!);
  });
});
