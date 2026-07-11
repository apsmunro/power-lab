import { describe, it, expect } from "vitest";
import { buildReport } from "./report";
import { twoSampleT } from "../designs/twoSampleT";
import { survival } from "../designs/survival";

describe("report builder", () => {
  it("composes a solved-n methods paragraph with the key numbers", () => {
    const values = { n1: 64, ratio: 1, d: 0.5, alpha: 0.05, tails: 2 };
    const model = buildReport({
      design: twoSampleT,
      values,
      solveFor: "n1",
      targetPower: 0.8,
      power: twoSampleT.power(values),
      url: "https://example.test/#design=two-sample-t&n1=64",
    });
    expect(model.resultValue).toBe("64");
    expect(model.methods).toContain("64 + 64 = 128 participants");
    expect(model.methods).toContain("80% power");
    expect(model.methods).toContain("Cohen's d) = 0.50");
    expect(model.methods).toContain("two-sided");
    expect(model.methods).toContain("Cohen J (1988)");
    expect(model.methods).toContain("https://example.test");
    // The solved parameter must not be listed as an assumption.
    expect(model.methods).not.toContain("n per group (group 1) =");
    expect(model.rows.find((r) => r.solved)?.label).toContain("n per group");
  });

  it("composes a power-mode paragraph for survival with events", () => {
    const values = {
      n1: 150,
      ratio: 1,
      hr: 0.7,
      median1: 12,
      accrual: 24,
      followup: 12,
      dropout12: 0.1,
      alpha: 0.05,
      tails: 2,
    };
    const model = buildReport({
      design: survival,
      values,
      solveFor: "power",
      targetPower: 0.8,
      power: survival.power(values),
      url: "https://example.test/#design=survival",
    });
    expect(model.resultLabel).toBe("Power");
    expect(model.methods).toContain("time to event");
    expect(model.methods).toContain("expected events");
    expect(model.methods).toContain("hazard ratio (HR) = 0.70");
    expect(model.methods).toContain("Schoenfeld DA (1983)");
  });
});
