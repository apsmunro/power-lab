/**
 * The design registry contract.
 *
 * A "design" is one experimental design (two-sample t, cluster
 * randomized, time-to-event, ...). Each declares its parameters and a
 * single pure function power(values). Everything else the app does —
 * solving for N, solving for a detectable effect, drawing power
 * curves — is generic code driven by this interface.
 */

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
}

export interface Design {
  id: string;
  name: string;
  /** One-paragraph description of what the design assumes. */
  summary: string;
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
}
