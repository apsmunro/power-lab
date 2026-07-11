/**
 * The printable report. Hidden on screen; @media print hides the app
 * and shows this instead, so "Print report" (window.print / save as
 * PDF) produces a one-page summary: parameters, result, a methods
 * paragraph ready for a protocol, the formula, the citation, and the
 * shareable URL that reproduces the calculation.
 */

import type { Design, ParamValues } from "../lib/design";
import type { ReportModel } from "../lib/report";
import { PowerCurve } from "./PowerCurve";

interface Props {
  model: ReportModel;
  design: Design;
  values: ParamValues;
}

export function Report({ model, design, values }: Props) {
  return (
    <section className="report" aria-hidden="true">
      <h1>Power Lab — {model.designName}</h1>
      <div className="report-meta">
        Generated {new Date().toISOString().slice(0, 10)}
      </div>

      <h2>Result</h2>
      <div className="report-result">
        {model.resultLabel}: {model.resultValue}
      </div>
      <p>{model.resultDetail}</p>

      <h2>Parameters</h2>
      <table>
        <tbody>
          {model.rows.map((r) => (
            <tr key={r.label}>
              <td>
                {r.label}
                {r.solved ? " (solved)" : ""}
              </td>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Power curve</h2>
      <PowerCurve design={design} values={values} />

      <h2>Methods text</h2>
      <p className="report-methods">{model.methods}</p>

      <h2>Calculation</h2>
      <p className="report-formula">{model.formula}</p>
      {model.citation && <p className="report-formula">{model.citation}</p>}

      <p className="report-url">{model.url}</p>

      <div className="report-footer">
        Power Lab computes power from one pure function per design and
        derives sample sizes and detectable effects from it by root
        finding. Engines are validated against published references by an
        automated test suite, and the running source code is inspectable
        in the app's audit panel.
      </div>
    </section>
  );
}
