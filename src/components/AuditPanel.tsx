/**
 * The audit panel shows the code that produced the number on screen.
 * The sources are imported with Vite's `?raw` suffix, so the text
 * displayed is the same file the bundler compiled — it cannot drift
 * from what actually ran.
 */

import type { Design } from "../lib/design";
import twoSampleTSrc from "../designs/twoSampleT.ts?raw";
import twoSampleTRawSrc from "../designs/twoSampleTRaw.ts?raw";
import pairedTSrc from "../designs/pairedT.ts?raw";
import twoProportionsSrc from "../designs/twoProportions.ts?raw";
import twoProportionsORSrc from "../designs/twoProportionsOR.ts?raw";
import niProportionsSrc from "../designs/niProportions.ts?raw";
import niProportionsORSrc from "../designs/niProportionsOR.ts?raw";
import niMeansSrc from "../designs/niMeans.ts?raw";
import niMeansRawSrc from "../designs/niMeansRaw.ts?raw";
import equivalenceMeansSrc from "../designs/equivalenceMeans.ts?raw";
import equivalenceMeansRawSrc from "../designs/equivalenceMeansRaw.ts?raw";
import equivalenceProportionsSrc from "../designs/equivalenceProportions.ts?raw";
import equivalenceProportionsORSrc from "../designs/equivalenceProportionsOR.ts?raw";
import survivalSrc from "../designs/survival.ts?raw";
import clusterContinuousSrc from "../designs/clusterContinuous.ts?raw";
import clusterBinarySrc from "../designs/clusterBinary.ts?raw";
import crossoverSrc from "../designs/crossover.ts?raw";
import steppedWedgeSrc from "../designs/steppedWedge.ts?raw";
import correlationSrc from "../designs/correlation.ts?raw";
import regressionSrc from "../designs/regression.ts?raw";
import oneWayAnovaSrc from "../designs/oneWayAnova.ts?raw";
import distributionsSrc from "../lib/distributions.ts?raw";
import specialSrc from "../lib/special.ts?raw";
import solveSrc from "../lib/solve.ts?raw";

const designSources: Record<string, { file: string; src: string }> = {
  "two-sample-t": { file: "twoSampleT.ts", src: twoSampleTSrc },
  "two-sample-t-raw": { file: "twoSampleTRaw.ts", src: twoSampleTRawSrc },
  "paired-t": { file: "pairedT.ts", src: pairedTSrc },
  "two-proportions": { file: "twoProportions.ts", src: twoProportionsSrc },
  "two-proportions-or": {
    file: "twoProportionsOR.ts",
    src: twoProportionsORSrc,
  },
  "ni-proportions": { file: "niProportions.ts", src: niProportionsSrc },
  "ni-proportions-or": {
    file: "niProportionsOR.ts",
    src: niProportionsORSrc,
  },
  "ni-means": { file: "niMeans.ts", src: niMeansSrc },
  "ni-means-raw": { file: "niMeansRaw.ts", src: niMeansRawSrc },
  "equivalence-means": {
    file: "equivalenceMeans.ts",
    src: equivalenceMeansSrc,
  },
  "equivalence-means-raw": {
    file: "equivalenceMeansRaw.ts",
    src: equivalenceMeansRawSrc,
  },
  "equivalence-proportions": {
    file: "equivalenceProportions.ts",
    src: equivalenceProportionsSrc,
  },
  "equivalence-proportions-or": {
    file: "equivalenceProportionsOR.ts",
    src: equivalenceProportionsORSrc,
  },
  survival: { file: "survival.ts", src: survivalSrc },
  "cluster-continuous": {
    file: "clusterContinuous.ts",
    src: clusterContinuousSrc,
  },
  "cluster-binary": { file: "clusterBinary.ts", src: clusterBinarySrc },
  crossover: { file: "crossover.ts", src: crossoverSrc },
  "stepped-wedge": { file: "steppedWedge.ts", src: steppedWedgeSrc },
  correlation: { file: "correlation.ts", src: correlationSrc },
  regression: { file: "regression.ts", src: regressionSrc },
  "one-way-anova": { file: "oneWayAnova.ts", src: oneWayAnovaSrc },
};

interface Props {
  design: Design;
}

export function AuditPanel({ design }: Props) {
  const d = designSources[design.id];
  const sources: [string, string][] = [
    [`designs/${d.file} — the design`, d.src],
    ["lib/distributions.ts — noncentral t", distributionsSrc],
    ["lib/special.ts — gamma, beta, normal", specialSrc],
    ["lib/solve.ts — how calculations are flipped", solveSrc],
  ];

  return (
    <details className="audit">
      <summary>Audit this calculation</summary>
      <div className="audit-body">
        <p className="audit-formula">
          <strong>Formula.</strong> {design.formula}
          {design.citation && (
            <>
              <br />
              <strong>Source.</strong> {design.citation}
            </>
          )}
        </p>
        <p>
          Below is the exact source code that computed the results above,
          embedded from the running build. Solving for sample size or effect
          size uses no separate formula: the app finds the root of this same
          power function by bisection (see <code>lib/solve.ts</code>).
          Validation cases and tolerances are stated in the test files
          (<code>*.test.ts</code>) in the repository.
        </p>
        {sources.map(([name, src]) => (
          <details key={name} className="audit-source">
            <summary>
              <code>{name}</code>
            </summary>
            <pre>
              <code>{src}</code>
            </pre>
          </details>
        ))}
      </div>
    </details>
  );
}
