import { describe, it, expect } from "vitest";
import { encodeState, decodeState } from "./urlState";
import { designs } from "../designs";

describe("urlState", () => {
  it("round-trips every design at defaults", () => {
    for (const d of designs) {
      const state = {
        designId: d.id,
        solveFor: "power",
        targetPower: 0.8,
        values: Object.fromEntries(d.params.map((p) => [p.id, p.default])),
      };
      const back = decodeState("#" + encodeState(state), designs);
      expect(back).not.toBeNull();
      expect(back!.designId).toBe(d.id);
      expect(back!.values).toEqual(state.values);
    }
  });

  it("round-trips a solved state with non-default values", () => {
    const state = {
      designId: "survival",
      solveFor: "n1",
      targetPower: 0.9,
      values: {
        n1: 185,
        ratio: 1.5,
        hr: 0.72,
        median1: 18,
        accrual: 30,
        followup: 6,
        dropout12: 0.1,
        alpha: 0.05,
        tails: 2,
      },
    };
    const back = decodeState("#" + encodeState(state), designs);
    expect(back).toEqual(state);
  });

  it("returns null for empty or unknown-design hashes", () => {
    expect(decodeState("", designs)).toBeNull();
    expect(decodeState("#design=not-a-design&n1=50", designs)).toBeNull();
  });

  it("ignores junk parameters and clamps out-of-range values", () => {
    const back = decodeState(
      "#design=two-sample-t&n1=-5&d=99&alpha=abc&nonsense=1&tails=7",
      designs,
    );
    expect(back).not.toBeNull();
    expect(back!.values.n1).toBe(2); // clamped to min
    expect(back!.values.d).toBe(5); // clamped to solveMax
    expect(back!.values.alpha).toBe(0.05); // malformed → default
    expect(back!.values.tails).toBe(2); // invalid choice → default
  });

  it("falls back to power when solve target is not solvable", () => {
    const back = decodeState(
      "#design=two-proportions&solve=p1&target=2",
      designs,
    );
    expect(back!.solveFor).toBe("power");
    expect(back!.targetPower).toBe(0.99); // clamped
  });
});
