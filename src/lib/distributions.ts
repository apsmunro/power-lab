/**
 * Student t distribution: central CDF/quantile and the noncentral
 * survival function that all t-based power calculations reduce to.
 *
 * The noncentral t is computed by direct numerical integration rather
 * than the traditional series algorithm (AS 243). Rationale: the
 * integral form below is three lines of probability that a reader can
 * check by hand, and 160-point Gauss–Legendre quadrature on a smooth
 * integrand is accurate to ~1e-12 — verified against the central case
 * in distributions.test.ts.
 */

import { lgamma, incBeta, normCdf } from "./special";
import { bisect } from "./solve";

/** Central t CDF, via the regularized incomplete beta function. */
export function tCdf(t: number, df: number): number {
  if (!Number.isFinite(t)) return t > 0 ? 1 : 0;
  const x = df / (df + t * t);
  const p = 0.5 * incBeta(df / 2, 0.5, x);
  return t > 0 ? 1 - p : p;
}

// Quantiles are pure, so memoize: the sensitivity map asks for the
// same (p, df) hundreds of times per redraw.
const tqCache = new Map<string, number>();

/** Central t quantile, by bisection on tCdf. */
export function tQuantile(p: number, df: number): number {
  if (p <= 0 || p >= 1) throw new Error(`tQuantile: p=${p} out of (0,1)`);
  if (p === 0.5) return 0;
  if (p < 0.5) return -tQuantile(1 - p, df);
  const key = `${p}:${df}`;
  const hit = tqCache.get(key);
  if (hit !== undefined) return hit;
  let hi = 2;
  while (tCdf(hi, df) < p && hi < 1e12) hi *= 2;
  const root = bisect((t) => tCdf(t, df) - p, 0, hi, 1e-12);
  if (root === null) throw new Error("tQuantile: bracketing failed");
  if (tqCache.size > 4000) tqCache.clear();
  tqCache.set(key, root);
  return root;
}

/** Gauss–Legendre nodes and weights on [-1, 1] (Numerical Recipes §4.6). */
export function gaussLegendre(n: number): { x: Float64Array; w: Float64Array } {
  const x = new Float64Array(n);
  const w = new Float64Array(n);
  const m = Math.ceil(n / 2);
  for (let i = 0; i < m; i++) {
    let z = Math.cos((Math.PI * (i + 0.75)) / (n + 0.5));
    let z1 = Infinity;
    let pp = 0;
    while (Math.abs(z - z1) > 1e-15) {
      let p1 = 1;
      let p2 = 0;
      for (let j = 0; j < n; j++) {
        const p3 = p2;
        p2 = p1;
        p1 = ((2 * j + 1) * z * p2 - j * p3) / (j + 1);
      }
      pp = (n * (z * p1 - p2)) / (z * z - 1);
      z1 = z;
      z = z1 - p1 / pp;
    }
    x[i] = -z;
    x[n - 1 - i] = z;
    w[i] = 2 / ((1 - z * z) * pp * pp);
    w[n - 1 - i] = w[i];
  }
  return { x, w };
}

const GL = gaussLegendre(160);

/**
 * Noncentral t survival function: P(T > c) where
 * T = (Z + delta) / sqrt(V / df), Z ~ N(0,1), V ~ chi-square(df).
 *
 * Condition on S = sqrt(V / df). Given S = s,
 *   T > c  ⇔  Z > c·s − delta,  which has probability Φ(delta − c·s).
 * So P(T > c) = ∫ f_S(s) · Φ(delta − c·s) ds, integrated over the
 * density of S (a scaled chi distribution):
 *   log f_S(s) = (1 − df/2)·log 2 + (df/2)·log df
 *              + (df − 1)·log s − df·s²/2 − lgamma(df/2)
 */
export function noncentralTSF(c: number, df: number, delta: number): number {
  if (df <= 0) return NaN;
  // S concentrates around 1 with sd ≈ 1/sqrt(2·df); integrate a
  // ±14-sd window (clipped at 0), widened for small df where the
  // distribution is skewed.
  const sd = 1 / Math.sqrt(2 * df);
  const lo = Math.max(0, 1 - 14 * sd);
  const hi = 1 + 14 * sd + 4 / df;
  const halfWidth = (hi - lo) / 2;
  const mid = (lo + hi) / 2;
  const logNorm =
    (1 - df / 2) * Math.LN2 + (df / 2) * Math.log(df) - lgamma(df / 2);
  let sum = 0;
  for (let i = 0; i < GL.x.length; i++) {
    const s = mid + halfWidth * GL.x[i];
    if (s <= 0) continue;
    const logDens = logNorm + (df - 1) * Math.log(s) - (df * s * s) / 2;
    sum += GL.w[i] * Math.exp(logDens) * normCdf(delta - c * s);
  }
  const p = sum * halfWidth;
  return Math.min(1, Math.max(0, p));
}

/**
 * Joint noncentral t probability for TOST (equivalence) power:
 *   P(T1 > c AND T2 < −c)
 * where T1 = (Z + d1)/S and T2 = (Z + d2)/S share the same Z ~ N(0,1)
 * and S = sqrt(V/df) — as the two one-sided test statistics do, since
 * they use the same estimated SE. Given S = s the event is
 *   c·s − d1 < Z < −c·s − d2,
 * with probability max(0, Φ(−c·s − d2) − Φ(c·s − d1)); integrate over
 * the density of S exactly as in noncentralTSF. The usual
 * "sum of two powers − 1" formula is the large-df limit of this.
 */
export function noncentralTJointProb(
  c: number,
  df: number,
  d1: number,
  d2: number,
): number {
  if (df <= 0) return NaN;
  const sd = 1 / Math.sqrt(2 * df);
  const lo = Math.max(0, 1 - 14 * sd);
  const hi = 1 + 14 * sd + 4 / df;
  const halfWidth = (hi - lo) / 2;
  const mid = (lo + hi) / 2;
  const logNorm =
    (1 - df / 2) * Math.LN2 + (df / 2) * Math.log(df) - lgamma(df / 2);
  let sum = 0;
  for (let i = 0; i < GL.x.length; i++) {
    const s = mid + halfWidth * GL.x[i];
    if (s <= 0) continue;
    const band = normCdf(-c * s - d2) - normCdf(c * s - d1);
    if (band <= 0) continue;
    const logDens = logNorm + (df - 1) * Math.log(s) - (df * s * s) / 2;
    sum += GL.w[i] * Math.exp(logDens) * band;
  }
  const p = sum * halfWidth;
  return Math.min(1, Math.max(0, p));
}

/** Standard normal quantile, by bisection on normCdf. */
export function normQuantile(p: number): number {
  if (p <= 0 || p >= 1) throw new Error(`normQuantile: p=${p} out of (0,1)`);
  const root = bisect((z) => normCdf(z) - p, -12, 12, 1e-12);
  if (root === null) throw new Error("normQuantile: bracketing failed");
  return root;
}

/** Central F CDF, via the regularized incomplete beta function. */
export function fCdf(x: number, df1: number, df2: number): number {
  if (x <= 0) return 0;
  const y = (df1 * x) / (df1 * x + df2);
  return incBeta(df1 / 2, df2 / 2, y);
}

const fqCache = new Map<string, number>();

/** Central F quantile, by bisection on fCdf. */
export function fQuantile(p: number, df1: number, df2: number): number {
  if (p <= 0 || p >= 1) throw new Error(`fQuantile: p=${p} out of (0,1)`);
  const key = `${p}:${df1}:${df2}`;
  const hit = fqCache.get(key);
  if (hit !== undefined) return hit;
  let hi = 2;
  while (fCdf(hi, df1, df2) < p && hi < 1e12) hi *= 2;
  const root = bisect((x) => fCdf(x, df1, df2) - p, 0, hi, 1e-12);
  if (root === null) throw new Error("fQuantile: bracketing failed");
  if (fqCache.size > 4000) fqCache.clear();
  fqCache.set(key, root);
  return root;
}

/**
 * Noncentral F CDF: P(F ≤ x) with numerator df1, denominator df2 and
 * noncentrality lambda. Standard Poisson mixture of central beta terms,
 *   P(F ≤ x) = Σ_j Pois(λ/2)_j · I_y(df1/2 + j, df2/2),
 *   y = df1·x / (df1·x + df2),
 * summed outward from the largest Poisson weight so it stays fast and
 * stable even when lambda is large.
 */
export function noncentralFCdf(
  x: number,
  df1: number,
  df2: number,
  lambda: number,
): number {
  if (x <= 0) return 0;
  const y = (df1 * x) / (df1 * x + df2);
  if (lambda <= 0) return incBeta(df1 / 2, df2 / 2, y);
  const half = lambda / 2;
  const j0 = Math.max(0, Math.floor(half));
  const logW0 = -half + j0 * Math.log(half) - lgamma(j0 + 1);
  const w0 = Math.exp(logW0);
  let sum = 0;
  // From the modal weight downward…
  let w = w0;
  for (let j = j0; j >= 0; j--) {
    sum += w * incBeta(df1 / 2 + j, df2 / 2, y);
    if (w < 1e-17 && j < j0) break;
    w *= j / half; // Pois(j−1) = Pois(j) · j / (λ/2)
  }
  // …and upward.
  w = (w0 * half) / (j0 + 1);
  for (let j = j0 + 1; ; j++) {
    sum += w * incBeta(df1 / 2 + j, df2 / 2, y);
    if (w < 1e-17) break;
    w *= half / (j + 1);
  }
  return Math.min(1, Math.max(0, sum));
}

/** Noncentral F survival function, P(F > x). */
export function noncentralFSF(
  x: number,
  df1: number,
  df2: number,
  lambda: number,
): number {
  return 1 - noncentralFCdf(x, df1, df2, lambda);
}
