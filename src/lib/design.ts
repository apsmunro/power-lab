/**
 * The design registry contract.
 *
 * A "design" is one experimental design (two-sample t, cluster
 * randomized, time-to-event, ...). Each declares its parameters and a
 * single pure function power(values). Everything else the app does —
 * solving for N, solving for a detectable effect, drawing power
 * curves — is generic code driven by this interface.
 */

import type { Rng } from "./rng";

export type ParamValues = Record<string, number>;

export interface ParamChoice {
  value: number;
  label: string;
}

export interface ParamSpec {
  id: string;
  label: string;
  /** Short explanation shown next to the control. */
  hint?: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** Rendered as a segmented control instead of a slider. */
  choices?: ParamChoice[];
  /** Round the solved value up to an integer (sample sizes). */
  integer?: boolean;
  /** Bracket used when solving for this parameter (defaults to min/max). */
  solveMin?: number;
  solveMax?: number;
  /** Format a value for display. */
  format?: (x: number) => string;
  /** Short mathematical symbol (d, f, r, Δ) used in chart labels. */
  symbol?: string;
}

/** One line on the power curve: a nearby what-if scenario. */
export interface EffectVariant {
  label: string;
  /** True for the user's actual settings (drawn solid). */
  main?: boolean;
  values: ParamValues;
}

export interface Design {
  id: string;
  name: string;
  /**
   * Short equivalent-analysis tag shown in the design picker and next
   * to the title ("≈ logistic regression"), for users who think in
   * regression models rather than named tests.
   */
  aka?: string;
  /** One-paragraph description of what the design assumes. */
  summary: string;
  /**
   * Extra sentence appended to the report's methods paragraph, e.g.
   * stating the equivalent regression analysis in protocol language.
   */
  methodsNote?: string;
  params: ParamSpec[];
  /** Parameter ids that the UI may solve for (power is always solvable). */
  solvables: string[];
  /**
   * Probability of rejecting the null, given the parameter values.
   * Pure, deterministic, and continuous in every parameter (sample
   * sizes are treated as real numbers so root finding is smooth;
   * rounding up happens only at the display layer).
   */
  power(values: ParamValues): number;
  /** Human-readable statement of the sample size implied by `values`. */
  describeN(values: ParamValues): string;
  /** Plain-text statement of the formula, for the audit panel. */
  formula: string;
  /** Citable source for the method, for reports and the audit panel. */
  citation?: string;
  /** Param id used as the x axis of the power curve (a sample size). */
  sampleParam: string;
  /** Param id treated as "the effect" for curve variants. */
  effectParam: string;
  /**
   * Param id that most threatens the design's assumptions (ICC,
   * dropout). Used as the default y axis of the sensitivity map;
   * falls back to effectParam.
   */
  sensitivityParam?: string;
  /**
   * Nearby scenarios drawn as faint companion curves. Defaults to the
   * effect parameter scaled by 0.75 / 1 / 1.25; designs where the
   * effect is not a simple scale (e.g. two proportions) override this.
   */
  effectVariants?(values: ParamValues): EffectVariant[];
  /**
   * One simulated trial at the current values: generate data with the
   * given RNG, run the design's actual analysis, return whether H0
   * was rejected. The rejection fraction over many runs must converge
   * on power() — the "verify by simulation" panel shows both.
   */
  simulate?(values: ParamValues, rng: Rng): boolean;
}
