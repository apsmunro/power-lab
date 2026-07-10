import { describe, it, expect } from "vitest";
import { makeRng } from "./rng";

describe("rng", () => {
  it("is reproducible: same seed, same sequence", () => {
    const a = makeRng(1959);
    const b = makeRng(1959);
    for (let i = 0; i < 100; i++) {
      expect(a.next()).toBe(b.next());
    }
    const c = makeRng(1959);
    const d = makeRng(1960);
    let same = 0;
    for (let i = 0; i < 100; i++) if (c.next() === d.next()) same++;
    expect(same).toBeLessThan(3);
  });

  it("uniforms have the right mean and range", () => {
    const rng = makeRng(42);
    let sum = 0;
    let outOfRange = 0;
    for (let i = 0; i < 100000; i++) {
      const u = rng.next();
      if (u < 0 || u >= 1) outOfRange++;
      sum += u;
    }
    expect(outOfRange).toBe(0);
    expect(sum / 100000).toBeCloseTo(0.5, 2);
  });

  it("normals have mean ~0, sd ~1, and sane tails", () => {
    const rng = makeRng(7);
    const n = 200000;
    let sum = 0;
    let sumSq = 0;
    let beyond2 = 0;
    for (let i = 0; i < n; i++) {
      const z = rng.normal();
      sum += z;
      sumSq += z * z;
      if (Math.abs(z) > 1.959964) beyond2++;
    }
    const mean = sum / n;
    const sd = Math.sqrt(sumSq / n - mean * mean);
    expect(Math.abs(mean)).toBeLessThan(0.01);
    expect(sd).toBeCloseTo(1, 2);
    expect(beyond2 / n).toBeCloseTo(0.05, 2);
  });
});
