import { useEffect, useMemo, useState } from "react";
import type { Design, ParamValues } from "./lib/design";
import { solveForParam } from "./lib/solve";
import { decodeState, encodeState } from "./lib/urlState";
import { buildReport } from "./lib/report";
import { designs, designFamilies } from "./designs";
import { Report } from "./components/Report";
import { ParamControl } from "./components/ParamControl";
import { PowerCurve } from "./components/PowerCurve";
import { SensitivityMap } from "./components/SensitivityMap";
import { SimulationPanel } from "./components/SimulationPanel";
import { AuditPanel } from "./components/AuditPanel";

type SolveTarget = "power" | string;

const defaultsOf = (d: Design): ParamValues =>
  Object.fromEntries(d.params.map((p) => [p.id, p.default]));

const fromUrl = decodeState(window.location.hash, designs);

export default function App() {
  const [designId, setDesignId] = useState(fromUrl?.designId ?? designs[0].id);
  const [solveFor, setSolveFor] = useState<SolveTarget>(
    fromUrl?.solveFor ?? "power",
  );
  const [valuesByDesign, setValuesByDesign] = useState<
    Record<string, ParamValues>
  >(() => {
    const byDesign = Object.fromEntries(
      designs.map((d) => [d.id, defaultsOf(d)]),
    );
    if (fromUrl) byDesign[fromUrl.designId] = fromUrl.values;
    return byDesign;
  });
  const [targetPower, setTargetPower] = useState(fromUrl?.targetPower ?? 0.8);
  const [copied, setCopied] = useState<"link" | "methods" | null>(null);
  const [mapOpen, setMapOpen] = useState(false);

  const design = designs.find((d) => d.id === designId)!;
  const values = valuesByDesign[designId];

  // Keep the URL in sync so the address bar is always a shareable link.
  useEffect(() => {
    const hash = encodeState({ designId, solveFor, targetPower, values });
    window.history.replaceState(null, "", "#" + hash);
  }, [designId, solveFor, targetPower, values]);

  const flashCopied = (what: "link" | "methods") => {
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1600);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    flashCopied("link");
  };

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

  const displayValues =
    result.kind === "solved" ? result.valuesAtSolution : values;

  const report =
    result.kind === "fail"
      ? null
      : buildReport({
          design,
          values: displayValues,
          solveFor,
          targetPower,
          power: design.power(displayValues),
          // Built from state, not location.href: the hash effect runs
          // after render, so the address bar lags one interaction.
          url:
            window.location.origin +
            window.location.pathname +
            "#" +
            encodeState({ designId, solveFor, targetPower, values }),
        });

  const copyMethods = async () => {
    if (!report) return;
    await navigator.clipboard.writeText(report.methods);
    flashCopied("methods");
  };

  return (
    <div className="app">
      <header>
        <h1>Power Lab</h1>
        <p className="tagline">
          Statistical power for experimental designs — solvable in any
          direction, with the working shown.
        </p>
      </header>

      <div className="design-picker">
        {designFamilies.map((fam) => (
          <div key={fam.label} className="picker-family">
            <div className="picker-family-label">{fam.label}</div>
            <div className="picker-family-buttons">
              {fam.designs.map((d) => (
                <button
                  key={d.id}
                  className={d.id === designId ? "active" : ""}
                  onClick={() => pickDesign(d.id)}
                >
                  {d.name}
                  {d.aka && <span className="picker-aka">{d.aka}</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="design-title">
        <h2>
          {design.name}
          {design.aka && <span className="title-aka">{design.aka}</span>}
        </h2>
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
        <div className="toolbar">
          <button className="copy-link" onClick={copyLink}>
            {copied === "link" ? "Link copied" : "Copy link"}
          </button>
          <button
            className="copy-link"
            onClick={copyMethods}
            disabled={!report}
          >
            {copied === "methods" ? "Methods copied" : "Copy methods text"}
          </button>
          <button
            className="copy-link"
            onClick={() => window.print()}
            disabled={!report}
          >
            Print report
          </button>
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

      <details
        className="sensmap"
        onToggle={(e) => setMapOpen((e.target as HTMLDetailsElement).open)}
      >
        <summary>Sensitivity map</summary>
        {mapOpen && (
          <SensitivityMap
            design={design}
            values={displayValues}
            target={solveFor !== "power" ? targetPower : 0.8}
            onAdopt={(updates) => {
              const usable = Object.fromEntries(
                Object.entries(updates).filter(([k]) => k !== solveFor),
              );
              setValuesByDesign((all) => ({
                ...all,
                [designId]: { ...all[designId], ...usable },
              }));
            }}
          />
        )}
      </details>

      {design.simulate && (
        <details className="simpanel">
          <summary>Verify by simulation</summary>
          <SimulationPanel design={design} values={displayValues} />
        </details>
      )}

      <AuditPanel design={design} />

      {report && (
        <Report model={report} design={design} values={displayValues} />
      )}

      <footer>
        <p>
          {designs.length} designs, each validated against published
          references (R&nbsp;<code>pwr</code>, Cohen, Fleiss, Schoenfeld,
          Donner &amp; Klar, Blackwelder, Hussey &amp; Hughes); tolerances
          are stated in the <code>*.test.ts</code> file beside each
          engine, and designs with a simulation model can be checked
          against thousands of fake trials in the panel above.
        </p>
      </footer>
    </div>
  );
}
