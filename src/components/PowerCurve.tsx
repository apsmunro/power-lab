/**
 * Power vs sample size, as a family of curves for nearby effect sizes.
 * Hand-rolled SVG: no chart library needed for a scaffold, and every
 * pixel is derived from design.power() so the chart cannot disagree
 * with the readout. Which parameter is "the sample size" and which is
 * "the effect" comes from the design itself.
 */

import { useMemo } from "react";
import type { Design, EffectVariant, ParamValues } from "../lib/design";

interface Props {
  design: Design;
  values: ParamValues;
  /** Draw a dashed target line when solving for something. */
  targetPower?: number;
}

const W = 640;
const H = 340;
const M = { top: 18, right: 86, bottom: 44, left: 52 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

function defaultVariants(design: Design, values: ParamValues): EffectVariant[] {
  const spec = design.params.find((p) => p.id === design.effectParam)!;
  const sym = spec.symbol ?? spec.id;
  return [0.75, 1, 1.25].map((m) => {
    const e = values[design.effectParam] * m;
    return {
      label: `${sym} = ${e.toFixed(2)}`,
      main: m === 1,
      values: { ...values, [design.effectParam]: e },
    };
  });
}

export function PowerCurve({ design, values, targetPower }: Props) {
  const xId = design.sampleParam;
  const xSpec = design.params.find((p) => p.id === xId)!;
  const nCurrent = values[xId];
  const nMin = xSpec.min;
  const nMax = Math.max(nMin + 20, Math.ceil(nCurrent * 1.8));

  const curves = useMemo(() => {
    const variants = design.effectVariants
      ? design.effectVariants(values)
      : defaultVariants(design, values);
    const steps = 90;
    return variants.map((v) => {
      const pts: [number, number][] = [];
      for (let i = 0; i <= steps; i++) {
        const n = nMin + ((nMax - nMin) * i) / steps;
        pts.push([n, design.power({ ...v.values, [xId]: n })]);
      }
      return { ...v, pts };
    });
  }, [design, values, xId, nMin, nMax]);

  const x = (n: number) => M.left + ((n - nMin) / (nMax - nMin)) * PW;
  const y = (p: number) => M.top + (1 - p) * PH;

  const currentPower = design.power(values);

  const path = (pts: [number, number][]) =>
    pts
      .map(([n, p], i) => `${i === 0 ? "M" : "L"}${x(n).toFixed(1)},${y(p).toFixed(1)}`)
      .join("");

  // Right-edge labels: push apart when curves converge near 100%.
  const labelYs = useMemo(() => {
    const raw = curves.map((c) => y(c.pts[c.pts.length - 1][1]));
    const order = raw.map((_, i) => i).sort((a, b) => raw[a] - raw[b]);
    const MIN_GAP = 13;
    const placed = [...raw];
    let prev = -Infinity;
    for (const i of order) {
      placed[i] = Math.max(placed[i], prev + MIN_GAP);
      prev = placed[i];
    }
    return placed;
  }, [curves]);

  const xTicks = useMemo(() => {
    const step = niceStep((nMax - nMin) / 5);
    const ticks: number[] = [];
    for (let t = Math.ceil(nMin / step) * step; t <= nMax; t += step) ticks.push(t);
    return ticks;
  }, [nMin, nMax]);

  return (
    <figure className="curve">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Power against sample size, for the chosen effect size and nearby alternatives"
      >
        {/* y gridlines + labels */}
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (
          <g key={p}>
            <line x1={M.left} x2={W - M.right} y1={y(p)} y2={y(p)} className="grid" />
            <text x={M.left - 8} y={y(p) + 4} className="tick" textAnchor="end">
              {(p * 100).toFixed(0)}%
            </text>
          </g>
        ))}
        {/* x ticks */}
        {xTicks.map((t) => (
          <text key={t} x={x(t)} y={H - M.bottom + 18} className="tick" textAnchor="middle">
            {t}
          </text>
        ))}
        <text x={M.left + PW / 2} y={H - 6} className="axis-label" textAnchor="middle">
          {xSpec.label}
        </text>

        {targetPower !== undefined && (
          <line
            x1={M.left}
            x2={W - M.right}
            y1={y(targetPower)}
            y2={y(targetPower)}
            className="target-line"
          />
        )}

        {curves.map((c, i) => (
          <g key={c.label}>
            <path d={path(c.pts)} className={c.main ? "curve-main" : "curve-side"} />
            <text
              x={W - M.right + 6}
              y={labelYs[i] + 4}
              className={c.main ? "curve-label main" : "curve-label"}
            >
              {c.label}
            </text>
          </g>
        ))}

        <circle cx={x(Math.min(nCurrent, nMax))} cy={y(currentPower)} r={5} className="marker" />
      </svg>
      <figcaption>
        Power against sample size. The solid line is your effect size; the
        faint lines show effects 25% smaller and larger — the honest
        uncertainty band around any effect-size guess.
      </figcaption>
    </figure>
  );
}

function niceStep(raw: number): number {
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const r = raw / mag;
  if (r < 1.5) return mag;
  if (r < 3.5) return 2 * mag;
  if (r < 7.5) return 5 * mag;
  return 10 * mag;
}
