/**
 * Multiple regression: R²-increment F test (Cohen's f²).
 *
 * Test whether u predictors of interest add explanatory power over w
 * covariates already in the model — the general form that covers the
 * overall F test (w = 0) and a single added predictor (u = 1) alike.
 * The effect size is Cohen's
 *   f² = ΔR² / (1 − R²_full)
 * (variance explained by the tested set, relative to what the full
 * model leaves unexplained). Power is a noncentral F with
 *   df1 = u,   df2 = n − u − w − 1,   λ = f²·(df1 + df2 + 1) = f²·(n − w)
 * — Cohen's λ convention, the one R's pwr::pwr.f2.test uses. At f² = 0
 * the noncentrality vanishes and power is exactly α.
 * Validation cases in regression.test.ts (u = 1, w = 0 agrees with the
 * correlation engine at r² = f²/(1+f²); the pwr manual's u = 3,
 * f² = 0.15 example solves to n ≈ 77).
 */

import type { Design, ParamValues } from "../lib/design";
import { fQuantile, noncentralFSF } from "../lib/distributions";

export function regressionPower(v: ParamValues): number {
  const n = v.n;
  const u = v.kTested;
  const w = v.kCov;
  const df2 = n - u - w - 1;
  if (df2 < 1) return 0;
  const lambda = v.f2 * (n - w);
  const c = fQuantile(1 - v.alpha, u, df2);
  return noncentralFSF(c, u, df2, lambda);
}

export const regression: Design = {
  id: "regression",
  name: "Regression (R² increment)",
  summary:
    "Test whether a set of predictors adds explanatory power to a linear regression, over any covariates already in the model. The effect size is Cohen's f² = ΔR²/(1−R²_full): 0.02 is small, 0.15 medium, 0.35 large. With one tested predictor and no covariates this is the overall test of a simple regression slope.",
  params: [
    {
      id: "n",
      label: "Sample size (n)",
      hint: "Number of observations",
      min: 10,
      max: 1000,
      step: 5,
      default: 100,
      integer: true,
      solveMin: 5,
      solveMax: 1000000,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "kTested",
      label: "Predictors tested (u)",
      hint: "Terms in the increment — the numerator df",
      min: 1,
      max: 20,
      step: 1,
      default: 1,
      integer: true,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "kCov",
      label: "Covariates already in the model (w)",
      hint: "Adjusted-for terms not being tested",
      min: 0,
      max: 30,
      step: 1,
      default: 0,
      integer: true,
      format: (x) => String(Math.round(x)),
    },
    {
      id: "f2",
      label: "Effect size (Cohen's f²)",
      hint: "ΔR²/(1−R²_full); 0.02 small, 0.15 medium, 0.35 large",
      min: 0.01,
      max: 1,
      step: 0.005,
      default: 0.15,
      solveMin: 0.0001,
      solveMax: 5,
      format: (x) => x.toFixed(3),
      symbol: "f²",
    },
    {
      id: "alpha",
      label: "Significance level α",
      hint: "Type I error rate",
      min: 0.005,
      max: 0.2,
      step: 0.005,
      default: 0.05,
      format: (x) => x.toFixed(3),
    },
  ],
  solvables: ["n", "f2"],
  sampleParam: "n",
  effectParam: "f2",
  power: regressionPower,
  describeN(v) {
    const n = Math.ceil(v.n);
    const u = Math.round(v.kTested);
    const w = Math.round(v.kCov);
    return `${n} observations (${u} tested + ${w} covariate ${w === 1 ? "term" : "terms"}, error df ${n - u - w - 1})`;
  },
  formula:
    "f² = ΔR²/(1 − R²_full);  df1 = u;  df2 = n − u − w − 1;  λ = f²·(n − w);  " +
    "power = P(F > F[1−α; df1, df2]) with F ~ noncentral F(df1, df2, λ).",
  citation:
    "Cohen J (1988), Statistical Power Analysis for the Behavioral Sciences, 2nd ed., ch. 9. Matches R pwr::pwr.f2.test.",
};
