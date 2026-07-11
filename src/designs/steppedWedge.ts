/**
 * Stepped-wedge cluster randomized trial, cross-sectional, continuous
 * outcome (Hussey & Hughes 2007).
 *
 * All clusters start in control and cross to intervention in randomly
 * assigned steps: with S steps and g clusters per step there are
 * T = S + 1 measurement periods and I = S·g clusters. Time effects
 * are confounded with the rollout, so the analysis (linear mixed
 * model with fixed period effects and a random cluster intercept)
 * must and does adjust for them.
 *
 * With total variance 1, cluster variance τ² = ICC, individual
 * variance 1 − ICC, and cluster-period means carrying w = (1−ICC)/m,
 * Hussey & Hughes give the treatment-effect variance in closed form:
 *   U = ΣX,  W = Σ_t(Σ_i X_it)²,  V = Σ_i(Σ_t X_it)²
 *   Var(θ̂) = I·w·(w + T·τ²) /
 *            [(I·U − W)·w + (U² + I·T·U − T·W − I·V)·τ²]
 *   power = Φ(d/√Var − z[1−α/2]) + Φ(−d/√Var − z[1−α/2])
 * The same variance also comes out of explicit GLS, (X'V⁻¹X)⁻¹ — the
 * tests require the two routes to agree to 1e-9, and simulate() runs
 * the actual GLS analysis (with a secular time trend baked into the
 * data) so the Monte Carlo check exercises the whole model.
 */

import type { Design, ParamValues } from "../lib/design";
import type { Rng } from "../lib/rng";
import { normCdf } from "../lib/special";
import { normQuantile } from "../lib/distributions";

/** Rollout patterns: cluster in step s is on intervention from period s+1. */
function patterns(S: number): number[][] {
  const T = S + 1;
  return Array.from({ length: S }, (_, s) =>
    Array.from({ length: T }, (_, t) => (t >= s + 1 ? 1 : 0)),
  );
}

/** Hussey–Hughes closed-form Var(θ̂); Infinity if the design carries no information. */
export function hhVarTheta(v: ParamValues): number {
  const S = Math.round(v.steps);
  const g = v.g;
  const T = S + 1;
  const I = S * g;
  const tau2 = v.icc;
  const w = (1 - v.icc) / v.m;
  const pats = patterns(S);
  const colSums = new Array<number>(T).fill(0);
  for (const p of pats) {
    for (let t = 0; t < T; t++) colSums[t] += g * p[t];
  }
  let U = 0;
  let W = 0;
  for (let t = 0; t < T; t++) {
    U += colSums[t];
    W += colSums[t] * colSums[t];
  }
  let V = 0;
  for (const p of pats) {
    const row = p.reduce((a, b) => a + b, 0);
    V += g * row * row;
  }
  const num = I * w * (w + T * tau2);
  const den = (I * U - W) * w + (U * U + I * T * U - T * W - I * V) * tau2;
  if (den <= 1e-12) return Infinity;
  return num / den;
}

/** Solve A x = b by Gauss–Jordan with partial pivoting (small systems). */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    }
    [M[col], M[piv]] = [M[piv], M[col]];
    const d = M[col][col];
    if (Math.abs(d) < 1e-12) throw new Error("solveLinear: singular system");
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r][col] / d;
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[r][c] -= f * M[col][c];
    }
  }
  return M.map((row, i) => row[n] / M[i][i]);
}

interface GlsPieces {
  T: number;
  p: number;
  g: number;
  pats: number[][];
  w: number;
  cJ: number;
  A: number[][];
}

/** Normal equations X'V⁻¹X for fixed effects (T period effects + θ). */
function glsPieces(v: ParamValues): GlsPieces {
  const S = Math.round(v.steps);
  const g = Math.round(v.g);
  const T = S + 1;
  const p = T + 1;
  const tau2 = v.icc;
  const w = (1 - v.icc) / v.m;
  const cJ = tau2 / (w + T * tau2); // V⁻¹ = (1/w)(I − cJ·J)
  const pats = patterns(S);
  const A: number[][] = Array.from({ length: p }, () =>
    new Array<number>(p).fill(0),
  );
  const I = S * g;
  // Top-left block: Σ_i V⁻¹ = I·V⁻¹.
  for (let t = 0; t < T; t++) {
    for (let t2 = 0; t2 < T; t2++) {
      A[t][t2] = (I / w) * ((t === t2 ? 1 : 0) - cJ);
    }
  }
  // Cross terms and the θ diagonal.
  for (const x of pats) {
    const sx = x.reduce((a, b) => a + b, 0);
    for (let t = 0; t < T; t++) {
      const vx = (x[t] - cJ * sx) / w; // (V⁻¹x)_t
      A[t][p - 1] += g * vx;
      A[p - 1][t] += g * vx;
      A[p - 1][p - 1] += g * x[t] * vx;
    }
  }
  return { T, p, g, pats, w, cJ, A };
}

/** Var(θ̂) via explicit GLS — must equal hhVarTheta (tested). */
export function glsVarTheta(v: ParamValues): number {
  const { p, A } = glsPieces(v);
  const e = new Array<number>(p).fill(0);
  e[p - 1] = 1;
  return solveLinear(A, e)[p - 1];
}

export function steppedWedgePower(v: ParamValues): number {
  const varTheta = hhVarTheta(v);
  const z = normQuantile(1 - v.alpha / 2);
  if (!Number.isFinite(varTheta)) {
    // No within-period contrast: the test cannot beat its own alpha.
    return 2 * normCdf(-z);
  }
  const se = Math.sqrt(varTheta);
  return normCdf(v.d / se - z) + normCdf(-v.d / se - z);
}

export const steppedWedge: Design = {
  id: "stepped-wedge",
  name: "Stepped wedge",
  summary:
    "Every cluster starts in control and crosses to intervention in a randomly ordered sequence of steps — the pragmatic choice when the intervention must eventually reach everyone. Because the rollout is confounded with calendar time, the analysis carries fixed period effects and a random cluster intercept; power comes from the Hussey & Hughes variance of the adjusted treatment effect.",
  params: [
    {
      id: "steps",
      label: "Steps (S)",
      hint: "Crossing points; periods = S + 1",
      min: 2,
      max: 12,
      step: 1,
      default: 4,
      integer: true,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "g",
      label: "Clusters per step",
      hint: "Clusters crossing at each step",
      min: 1,
      max: 20,
      step: 1,
      default: 3,
      integer: true,
      solveMin: 1,
      solveMax: 1000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "m",
      label: "n per cluster-period",
      hint: "Individuals measured in each cluster each period",
      min: 1,
      max: 200,
      step: 1,
      default: 15,
      integer: true,
      solveMin: 1,
      solveMax: 100000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "d",
      label: "Effect size (SD units)",
      hint: "Treatment effect in total-SD units",
      min: 0.05,
      max: 1,
      step: 0.01,
      default: 0.3,
      solveMin: 0.001,
      solveMax: 3,
      format: (x) => x.toFixed(2),
      symbol: "d",
    },
    {
      id: "icc",
      label: "Intra-cluster correlation",
      hint: "Typical values: 0.01–0.1",
      min: 0,
      max: 0.2,
      step: 0.005,
      default: 0.05,
      format: (x) => x.toFixed(3),
    },
    {
      id: "alpha",
      label: "Significance level α",
      hint: "Type I error rate (two-sided)",
      min: 0.005,
      max: 0.2,
      step: 0.005,
      default: 0.05,
      format: (x) => x.toFixed(3),
    },
  ],
  solvables: ["g", "m", "d"],
  sampleParam: "g",
  effectParam: "d",
  sensitivityParam: "icc",
  power: steppedWedgePower,
  describeN(v) {
    const S = Math.round(v.steps);
    const g = Math.ceil(v.g);
    const m = Math.ceil(v.m);
    const T = S + 1;
    return `${S * g} clusters · ${T} periods · ${m} each = ${S * g * T * m} observations`;
  },
  formula:
    "T = S + 1;  I = S·g;  w = (1 − ICC)/m;  τ² = ICC;  " +
    "U = ΣX, W = Σ_t(Σ_i X_it)², V = Σ_i(Σ_t X_it)²;  " +
    "Var(θ̂) = I·w·(w + T·τ²) / [(I·U − W)·w + (U² + I·T·U − T·W − I·V)·τ²]  " +
    "(Hussey & Hughes 2007);  power = Φ(d/√Var − z[1−α/2]) + Φ(−d/√Var − z[1−α/2]).",
  citation:
    "Hussey MA, Hughes JP (2007), Design and analysis of stepped wedge cluster randomized trials, Contemporary Clinical Trials 28:182–191.",
  simulate(v: ParamValues, rng: Rng): boolean {
    const pieces = glsPieces(v);
    const { T, p, g, pats, w, cJ, A } = pieces;
    const tau = Math.sqrt(v.icc);
    const sw = Math.sqrt(w);
    // Wald test with the model's known-variance SE, matching the
    // Hussey–Hughes calculation.
    const e = new Array<number>(p).fill(0);
    e[p - 1] = 1;
    const seTheta = Math.sqrt(solveLinear(A, e)[p - 1]);
    // Simulate cluster-period means with a secular time trend the
    // period fixed effects must absorb.
    const b = new Array<number>(p).fill(0);
    const y = new Array<number>(T).fill(0);
    for (const x of pats) {
      for (let rep = 0; rep < g; rep++) {
        const u = tau * rng.normal();
        let sy = 0;
        for (let t = 0; t < T; t++) {
          y[t] = 0.1 * t + v.d * x[t] + u + sw * rng.normal();
          sy += y[t];
        }
        let xVy = 0;
        for (let t = 0; t < T; t++) {
          const vy = (y[t] - cJ * sy) / w; // (V⁻¹y)_t
          b[t] += vy;
          xVy += x[t] * vy;
        }
        b[p - 1] += xVy;
      }
    }
    const thetaHat = solveLinear(A, b)[p - 1];
    const z = normQuantile(1 - v.alpha / 2);
    return Math.abs(thetaHat / seTheta) > z;
  },
};
