/**
 * Report model: everything the printable report and the "copy methods
 * text" button need, composed from the design's own metadata so it
 * cannot drift from the calculation on screen.
 */

import type { Design, ParamSpec, ParamValues } from "./design";

export interface ReportInput {
  design: Design;
  /** Values at the solution when solving; current values otherwise. */
  values: ParamValues;
  /** "power" or the id of the solved parameter. */
  solveFor: string;
  targetPower: number;
  /** design.power(values). */
  power: number;
  url: string;
}

export interface ReportModel {
  designName: string;
  rows: { label: string; value: string; solved: boolean }[];
  resultLabel: string;
  resultValue: string;
  resultDetail: string;
  methods: string;
  formula: string;
  citation?: string;
  url: string;
}

function formatValue(spec: ParamSpec, x: number): string {
  if (spec.choices) {
    const c = spec.choices.find((c) => c.value === x);
    return c ? c.label : String(x);
  }
  return spec.format ? spec.format(x) : String(Number.parseFloat(x.toPrecision(6)));
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function buildReport(input: ReportInput): ReportModel {
  const { design, values, solveFor, targetPower, power, url } = input;
  const solvedSpec =
    solveFor === "power"
      ? null
      : design.params.find((p) => p.id === solveFor) ?? null;

  const rows = design.params.map((spec) => ({
    label: spec.label,
    value: formatValue(spec, values[spec.id]),
    solved: spec.id === solveFor,
  }));

  const assumptions = design.params
    .filter((p) => p.id !== solveFor)
    .map((p) => {
      const value = formatValue(p, values[p.id]);
      // Choice labels are Title case for the UI; running text wants
      // "test = two-sided", not "test = Two-sided".
      return `${lowerFirst(p.label)} = ${p.choices ? value.toLowerCase() : value}`;
    })
    .join("; ");

  let methods: string;
  let resultLabel: string;
  let resultValue: string;
  let resultDetail: string;

  if (solvedSpec) {
    resultLabel = solvedSpec.label;
    resultValue = formatValue(solvedSpec, values[solveFor]);
    resultDetail = `${design.describeN(values)} — achieved power ${pct(power)} (target ${(targetPower * 100).toFixed(0)}%)`;
    methods =
      `Sample size was calculated for a ${lowerFirst(design.name)}, solving the ` +
      `${lowerFirst(solvedSpec.label)} for ${(targetPower * 100).toFixed(0)}% power. ` +
      `Assuming ${assumptions}, the requirement is ${design.describeN(values)}, ` +
      `giving ${pct(power)} power. ` +
      (design.methodsNote ? `${design.methodsNote} ` : "") +
      (design.citation ? `Method: ${design.citation} ` : "") +
      `Calculated with Power Lab; exact settings: ${url}`;
  } else {
    resultLabel = "Power";
    resultValue = pct(power);
    resultDetail = design.describeN(values);
    methods =
      `Power was calculated for a ${lowerFirst(design.name)}. ` +
      `Assuming ${assumptions}, ${design.describeN(values)} provides ${pct(power)} power. ` +
      (design.methodsNote ? `${design.methodsNote} ` : "") +
      (design.citation ? `Method: ${design.citation} ` : "") +
      `Calculated with Power Lab; exact settings: ${url}`;
  }

  return {
    designName: design.name,
    rows,
    resultLabel,
    resultValue,
    resultDetail,
    methods,
    formula: design.formula,
    citation: design.citation,
    url,
  };
}

function lowerFirst(s: string): string {
  // Leave acronym-led labels (ICC, HR) alone.
  if (s.length > 1 && s[1] === s[1].toUpperCase() && s[1] !== " ") return s;
  return s[0].toLowerCase() + s.slice(1);
}
