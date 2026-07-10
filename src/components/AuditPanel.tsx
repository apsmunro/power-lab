/**
 * The audit panel shows the code that produced the number on screen.
 * The sources are imported with Vite's `?raw` suffix, so the text
 * displayed is the same file the bundler compiled — it cannot drift
 * from what actually ran.
 */

import type { Design } from "../lib/design";
import twoSampleTSrc from "../designs/twoSampleT.ts?raw";
import distributionsSrc from "../lib/distributions.ts?raw";
import specialSrc from "../lib/special.ts?raw";
import solveSrc from "../lib/solve.ts?raw";

const designSources: Record<string, string> = {
  "two-sample-t": twoSampleTSrc,
};

interface Props {
  design: Design;
}

export function AuditPanel({ design }: Props) {
  const sources: [string, string][] = [
    [`designs/${design.id}.ts — the design`, designSources[design.id] ?? ""],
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
