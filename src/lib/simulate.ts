/**
 * Monte Carlo runner for the "verify by simulation" panel.
 *
 * A design that implements simulate() defines one fake trial: generate
 * data under the current parameter values with the seeded RNG, run the
 * design's actual analysis, report whether H0 was rejected. This
 * runner repeats that thousands of times; the rejection fraction is an
 * unbiased estimate of power that owes nothing to the analytic
 * formula, so agreement between the two is genuine evidence both are
 * right. Runs are chunked through the event loop to keep the UI alive.
 */

import type { Design, ParamValues } from "./design";
import { makeRng } from "./rng";

export interface SimProgress {
  done: number;
  total: number;
  rejects: number;
}

export interface SimResult {
  runs: number;
  rejects: number;
  /** Rejection fraction — the Monte Carlo power estimate. */
  estimate: number;
  /** Half-width of the 95% CI for the estimate. */
  ciHalf: number;
  seed: number;
}

export async function runSimulation(
  design: Design,
  values: ParamValues,
  runs: number,
  seed: number,
  onProgress?: (p: SimProgress) => void,
): Promise<SimResult> {
  if (!design.simulate) throw new Error(`${design.id} has no simulate()`);
  const rng = makeRng(seed);
  let rejects = 0;
  const chunk = 1000;
  for (let done = 0; done < runs; ) {
    const end = Math.min(runs, done + chunk);
    for (; done < end; done++) {
      if (design.simulate(values, rng)) rejects++;
    }
    onProgress?.({ done, total: runs, rejects });
    await new Promise((r) => setTimeout(r, 0));
  }
  const p = rejects / runs;
  return {
    runs,
    rejects,
    estimate: p,
    ciHalf: 1.96 * Math.sqrt((p * (1 - p)) / runs),
    seed,
  };
}
