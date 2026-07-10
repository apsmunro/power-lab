/**
 * Root finding — the machinery behind "flip the calculation".
 *
 * Every design in Power Lab defines exactly one function:
 * power = f(parameters). Solving the other direction (N from power,
 * effect from power, ...) is done here by bisection on that same
 * function. There are no separate per-direction formulas to audit:
 * if the forward power function is right, the inversions are right.
 *
 * Bisection is deliberately chosen over faster methods: it is
 * bulletproof on monotone functions and trivially auditable. Power
 * functions are cheap, so the ~60 evaluations it needs are invisible.
 */

import type { Design, ParamValues } from "./design";

/**
 * Find x in [lo, hi] with f(x) = 0 by bisection.
 * Returns null if f(lo) and f(x) do not bracket a root.
 */
export function bisect(
  f: (x: number) => number,
  lo: number,
  hi: number,
  tol = 1e-9,
  maxIter = 200,
): number | null {
  let flo = f(lo);
  const fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return null;
  if (flo === 0) return lo;
  if (fhi === 0) return hi;
  if (flo * fhi > 0) return null;
  for (let i = 0; i < maxIter && hi - lo > tol; i++) {
    const mid = (lo + hi) / 2;
    const fm = f(mid);
    if (fm === 0) return mid;
    if (flo * fm < 0) {
      hi = mid;
    } else {
      lo = mid;
      flo = fm;
    }
  }
  return (lo + hi) / 2;
}

export interface SolveResult {
  /** Continuous solution (e.g. n = 63.77) or null if unattainable in range. */
  value: number | null;
  /** Why value is null, for display. */
  message?: string;
}

/**
 * Solve design.power(params) = targetPower for the parameter `paramId`,
 * holding every other parameter fixed at `fixed`.
 */
export function solveForParam(
  design: Design,
  paramId: string,
  targetPower: number,
  fixed: ParamValues,
): SolveResult {
  const spec = design.params.find((p) => p.id === paramId);
  if (!spec) return { value: null, message: `Unknown parameter ${paramId}` };
  const lo = spec.solveMin ?? spec.min;
  const hi = spec.solveMax ?? spec.max;
  const f = (x: number) => design.power({ ...fixed, [paramId]: x }) - targetPower;
  const root = bisect(f, lo, hi);
  if (root === null) {
    const pLo = design.power({ ...fixed, [paramId]: lo });
    const pHi = design.power({ ...fixed, [paramId]: hi });
    const best = Math.max(pLo, pHi);
    return {
      value: null,
      message: `Target power ${(targetPower * 100).toFixed(0)}% is out of reach: over the allowed range of ${spec.label.toLowerCase()}, power spans ${(Math.min(pLo, pHi) * 100).toFixed(1)}–${(best * 100).toFixed(1)}%.`,
    };
  }
  return { value: root };
}
