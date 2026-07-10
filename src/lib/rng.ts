/**
 * Seeded random numbers for the simulation tier.
 *
 * xoshiro128** (32-bit, public domain, Blackman & Vigna) seeded via
 * splitmix32, with standard normals from the Marsaglia polar method.
 * Deterministic: the same seed always reproduces the same trials, so
 * every simulation result in the app can be re-run exactly.
 */

export interface Rng {
  /** Uniform on [0, 1). */
  next(): number;
  /** Standard normal. */
  normal(): number;
}

export function makeRng(seed: number): Rng {
  // splitmix32 expands the single seed into four state words.
  let sm = seed >>> 0;
  const split = () => {
    sm = (sm + 0x9e3779b9) >>> 0;
    let z = sm;
    z ^= z >>> 16;
    z = Math.imul(z, 0x21f0aaad);
    z ^= z >>> 15;
    z = Math.imul(z, 0x735a2d97);
    z ^= z >>> 15;
    return z >>> 0;
  };
  let s0 = split();
  let s1 = split();
  let s2 = split();
  let s3 = split();
  if ((s0 | s1 | s2 | s3) === 0) s0 = 1;

  const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;
  const nextU32 = () => {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 = (s2 ^ s0) >>> 0;
    s3 = (s3 ^ s1) >>> 0;
    s1 = (s1 ^ s2) >>> 0;
    s0 = (s0 ^ s3) >>> 0;
    s2 = (s2 ^ t) >>> 0;
    s3 = rotl(s3, 11);
    return result;
  };

  let spare: number | null = null;
  return {
    next: () => nextU32() / 4294967296,
    normal() {
      if (spare !== null) {
        const v = spare;
        spare = null;
        return v;
      }
      let u = 0;
      let v = 0;
      let s = 0;
      do {
        u = 2 * (nextU32() / 4294967296) - 1;
        v = 2 * (nextU32() / 4294967296) - 1;
        s = u * u + v * v;
      } while (s >= 1 || s === 0);
      const f = Math.sqrt((-2 * Math.log(s)) / s);
      spare = v * f;
      return u * f;
    },
  };
}
