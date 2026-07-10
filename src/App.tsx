import { useMemo, useState } from "react";
import type { Design, ParamValues } from "./lib/design";
import { solveForParam } from "./lib/solve";
import { designs } from "./designs";
import { ParamControl } from "./components/ParamControl";
import { PowerCurve } from "./components/PowerCurve";
import { AuditPanel } from "./components/AuditPanel";

type SolveTarget = "power" | string;

const defaultsOf = (d: Design): ParamValues =>
  Object.fromEntries(d.params.map((p) => [p.id, p.default]));

export default function App() {
  const [designId, setDesignId] = useState(designs[0].id);
  const [solveFor, setSolveFor] = useState<SolveTarget>("power");
  const [valuesByDesign, setValuesByDesign] = useState<
    Record<string, ParamValues>
  >(() => Object.fromEntries(designs.map((d) => [d.id, defaultsOf(d)])));
  const [targetPower, setTargetPower] = useState(0.8);

  const design = designs.find((d) => d.id === designId)!;
  const values = valuesByDesign[designId];

  const setValue = (id: string, x: number) =>
    setValuesByDesign((all) => ({
      ...all,
      [designId]: { ...all[designId], [id]: x },
    }));

  const pickDesign = (id: string) => {
    setDesignId(id);
    setSolveFor("power");
  };

  const result = useMemo(() => {
    if (solveFor === "power") {
      return { kind: "power" as const, power: design.power(values) };
    }
    const r = solveForParam(design, solveFor, targetPower, values);
    if (r.value === null) {
      return { kind: "fail" as const, message: r.message ?? "No solution." };
    }
    const spec = design.params.find((p) => p.id === solveFor)!;
    const solved = spec.integer ? Math.ceil(r.value) : r.value;
    const achieved = design.power({ ...values, [solveFor]: solved });
    return {
      kind: "solved" as const,
      spec,
      raw: r.value,
      solved,
      achieved,
      valuesAtSolution: { ...values, [solveFor]: solved },
    };
  }, [design, solveFor, values, targetPower]);

  const solveOptions = [
    { id: "power", label: "Power" },
    ...design.solvables.map((id) => ({
      id,
      label: design.params.find((p) => p.id === id)!.label,
    })),
  ];

  return (
    <div className="app">
      <header>
        <h1>Power Lab</h1>
        <p className="tagline">
          Statistical power for experimental designs — solvable in any
          direction, with the working shown.
        </p>
      </header>

      <div className="design-picker segmented wrap">
        {designs.map((d) => (
          <button
            key={d.id}
            className={d.id === designId ? "active" : ""}
            onClick={() => pickDesign(d.id)}
          >
            {d.name}
          </button>
        ))}
      </div>

      <div className="design-title">
        <h2>{design.name}</h2>
        <p>{design.summary}</p>
      </div>

      <div className="solve-row">
        <span className="solve-label">Solve for</span>
        <div className="segmented">
          {solveOptions.map((o) => (
            <button
              key={o.id}
              className={solveFor === o.id ? "active" : ""}
              onClick={() => setSolveFor(o.id)}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="layout">
        <aside className="panel controls">
          {solveFor !== "power" && (
            <ParamControl
              spec={{
                id: "targetPower",
                label: "Target power",
                hint: "Probability of detecting the effect if it is real",
                min: 0.5,
                max: 0.99,
                step: 0.01,
                default: 0.8,
                format: (x) => `${(x * 100).toFixed(0)}%`,
              }}
              value={targetPower}
              onChange={setTargetPower}
            />
          )}
          {design.params
            .filter((p) => p.id !== solveFor)
            .map((p) => (
              <ParamControl
                key={`${designId}-${p.id}`}
                spec={p}
                value={values[p.id]}
                onChange={(x) => setValue(p.id, x)}
              />
            ))}
        </aside>

        <main className="panel output">
          {result.kind === "power" && (
            <div className="result">
              <div className="result-label">Power</div>
              <div className="result-big">
                {(result.power * 100).toFixed(1)}%
              </div>
              <div className="result-sub">{design.describeN(values)}</div>
            </div>
          )}
          {result.kind === "solved" && (
            <div className="result">
              <div className="result-label">{result.spec.label}</div>
              <div className="result-big">
                {result.spec.format
                  ? result.spec.format(result.solved)
                  : result.solved.toPrecision(4)}
              </div>
              <div className="result-sub">
                {result.spec.integer ? (
                  <>
                    {design.describeN(result.valuesAtSolution)} · achieved
                    power {(result.achieved * 100).toFixed(1)}% (exact
                    solution {result.raw.toFixed(2)}, rounded up)
                  </>
                ) : (
                  <>
                    gives {(result.achieved * 100).toFixed(1)}% power with{" "}
                    {design.describeN(values)}
                  </>
                )}
              </div>
            </div>
          )}
          {result.kind === "fail" && (
            <div className="result">
              <div className="result-label">No solution</div>
              <div className="result-fail">{result.message}</div>
            </div>
          )}

          <PowerCurve
            design={design}
            values={
              result.kind === "solved" ? result.valuesAtSolution : values
            }
            targetPower={solveFor !== "power" ? targetPower : undefined}
          />
        </main>
      </div>

      <AuditPanel design={design} />

      <footer>
        <p>
          Seven analytic designs, each validated against published
          references (R&nbsp;<code>pwr</code>, Cohen, Fleiss, Schoenfeld,
          Donner &amp; Klar); tolerances are stated in the{" "}
          <code>*.test.ts</code> file beside each engine. Crossover and
          stepped-wedge designs arrive with the simulation tier.
        </p>
      </footer>
    </div>
  );
}
