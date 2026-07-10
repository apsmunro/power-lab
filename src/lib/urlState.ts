/**
 * Shareable URLs: the whole calculation — design, solve direction,
 * target, every parameter — lives in the location hash, so a link
 * pasted to a colleague reproduces the exact screen. Decoding is
 * defensive: unknown designs return null (the app falls back to
 * defaults), unknown or malformed parameters are ignored, numeric
 * values are clamped to each parameter's allowed range.
 */

import type { Design, ParamValues } from "./design";

export interface AppState {
  designId: string;
  /** "power" or the id of the parameter being solved for. */
  solveFor: string;
  targetPower: number;
  values: ParamValues;
}

const trim = (x: number) => String(Number.parseFloat(x.toPrecision(8)));

// Reserved keys; parameter ids are used verbatim, so no design may
// name a parameter "design", "solve", or "target".
export function encodeState(s: AppState): string {
  const p = new URLSearchParams();
  p.set("design", s.designId);
  if (s.solveFor !== "power") {
    p.set("solve", s.solveFor);
    p.set("target", trim(s.targetPower));
  }
  for (const [k, v] of Object.entries(s.values)) p.set(k, trim(v));
  return p.toString();
}

export function decodeState(hash: string, designs: Design[]): AppState | null {
  const raw = hash.replace(/^#/, "");
  if (!raw) return null;
  const p = new URLSearchParams(raw);
  const design = designs.find((d) => d.id === p.get("design"));
  if (!design) return null;

  const values: ParamValues = Object.fromEntries(
    design.params.map((spec) => [spec.id, spec.default]),
  );
  for (const spec of design.params) {
    const v = p.get(spec.id);
    if (v === null) continue;
    const x = Number(v);
    if (!Number.isFinite(x)) continue;
    // Allow values past the slider max (solved sample sizes often
    // are), but never past the solve bracket or below the minimum.
    const hi = spec.solveMax ?? spec.max;
    let clamped = Math.min(hi, Math.max(spec.min, x));
    if (spec.choices && !spec.choices.some((c) => c.value === clamped)) {
      clamped = spec.default;
    }
    values[spec.id] = clamped;
  }

  let solveFor = p.get("solve") ?? "power";
  if (solveFor !== "power" && !design.solvables.includes(solveFor)) {
    solveFor = "power";
  }

  let targetPower = Number(p.get("target"));
  if (!Number.isFinite(targetPower)) targetPower = 0.8;
  targetPower = Math.min(0.99, Math.max(0.5, targetPower));

  return { designId: design.id, solveFor, targetPower, values };
}
