/**
 * "Verify by simulation": run thousands of fake trials through the
 * design's actual analysis and compare the rejection fraction to the
 * analytic power. The two numbers come from unrelated code paths, so
 * agreement is real evidence. Seeded and reported, so any run can be
 * reproduced exactly.
 */

import { useEffect, useRef, useState } from "react";
import type { Design, ParamValues } from "../lib/design";
import { runSimulation, type SimResult } from "../lib/simulate";

interface Props {
  design: Design;
  values: ParamValues;
}

const RUN_OPTIONS = [2000, 10000, 50000];

export function SimulationPanel({ design, values }: Props) {
  const [runs, setRuns] = useState(10000);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<SimResult | null>(null);
  const seedRef = useRef(1959);

  // A stale result would silently describe different parameters.
  const valuesKey = JSON.stringify([design.id, values]);
  useEffect(() => {
    setResult(null);
    setProgress(0);
  }, [valuesKey]);

  const analytic = design.power(values);

  const run = async () => {
    setBusy(true);
    setResult(null);
    const seed = seedRef.current;
    seedRef.current += 1;
    const r = await runSimulation(design, values, runs, seed, (p) =>
      setProgress(p.done / p.total),
    );
    setResult(r);
    setBusy(false);
  };

  const consistent =
    result !== null &&
    Math.abs(result.estimate - analytic) <= result.ciHalf + 0.005;

  return (
    <div className="simpanel-body">
      <p className="simpanel-intro">
        Don't take the formula's word for it. This runs complete fake
        trials — data generated under your exact settings, analysed by the
        design's actual test — and counts how often the null is rejected.
        That fraction estimates power with no help from the formula above.
      </p>
      <div className="simpanel-controls">
        <select
          value={runs}
          onChange={(e) => setRuns(Number(e.target.value))}
          disabled={busy}
        >
          {RUN_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r.toLocaleString()} trials
            </option>
          ))}
        </select>
        <button className="simpanel-run" onClick={run} disabled={busy}>
          {busy ? "Simulating…" : "Run the trials"}
        </button>
      </div>
      {busy && (
        <div className="simbar">
          <div
            className="simbar-fill"
            style={{ width: `${(progress * 100).toFixed(1)}%` }}
          />
        </div>
      )}
      {result && (
        <div className="simpanel-result">
          <div className="simpanel-numbers">
            <span className="simpanel-est">
              {(result.estimate * 100).toFixed(1)}%
            </span>{" "}
            ± {(result.ciHalf * 100).toFixed(1)}% simulated · analytic{" "}
            {(analytic * 100).toFixed(1)}%
          </div>
          <div className={consistent ? "simpanel-ok" : "simpanel-bad"}>
            {consistent
              ? `Consistent: ${result.rejects.toLocaleString()} of ${result.runs.toLocaleString()} trials rejected, and the analytic answer sits inside the Monte Carlo interval.`
              : "The analytic answer fell outside the Monte Carlo interval. Chance alone does this in roughly 1 run in 20 — run again, or run more trials; a gap that survives 50,000 trials is worth reporting."}
          </div>
          <div className="simpanel-seed">
            seed {result.seed} — rerunning with the same seed reproduces
            this exactly
          </div>
        </div>
      )}
    </div>
  );
}
