/**
 * Sensitivity map: power as color over a grid of two parameters, with
 * everything else held at the current settings. Colors diverge around
 * the target power — warm below (underpowered), teal above — banded
 * in steps so equal-power contours read directly, plus a white edge
 * exactly at the target. Every cell is a real design.power() call.
 * Hover reads a cell; clicking adopts that point into the controls.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Design, ParamSpec, ParamValues } from "../lib/design";

interface Props {
  design: Design;
  values: ParamValues;
  target: number;
  onAdopt: (updates: ParamValues) => void;
}

const NX = 44;
const NY = 30;
const W = 640;
const H = 400;
const M = { top: 16, right: 120, bottom: 48, left: 70 };
const PW = W - M.left - M.right;
const PH = H - M.top - M.bottom;

function shade(p: number, target: number): string {
  const below = p < target;
  const span = below ? target : 1 - target;
  const t = span <= 0 ? 1 : Math.abs(p - target) / span;
  // 5 bands per side; the last band is the whole top fifth, so power
  // 0.96 and 1 − 1e-16 share a color (a band reserved for exactly 1.0
  // renders float noise as speckle).
  const band = Math.min(4, Math.floor(t * 5));
  const shadeT = (band + 0.5) / 5;
  const from = below ? [244, 233, 213] : [217, 231, 227];
  const to = below ? [164, 88, 30] : [10, 92, 86];
  const c = from.map((f, i) => Math.round(f + (to[i] - f) * shadeT));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

const fmt = (spec: ParamSpec, x: number) =>
  spec.format ? spec.format(x) : String(Number.parseFloat(x.toPrecision(3)));

export function SensitivityMap({ design, values, target, onAdopt }: Props) {
  const numeric = design.params.filter((p) => !p.choices);
  const defaultY = design.sensitivityParam ?? design.effectParam;
  const [xId, setXId] = useState(design.sampleParam);
  const [yId, setYId] = useState(defaultY);
  const [hover, setHover] = useState<{
    xv: number;
    yv: number;
    p: number;
  } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Reset axes when the design changes.
  useEffect(() => {
    setXId(design.sampleParam);
    setYId(design.sensitivityParam ?? design.effectParam);
    setHover(null);
  }, [design]);

  const xSpec = numeric.find((p) => p.id === xId) ?? numeric[0];
  const ySpec = numeric.find((p) => p.id === yId) ?? numeric[1];

  // The grid only depends on the OTHER parameters; changing the two
  // mapped ones just moves the marker.
  const otherKey = JSON.stringify(
    Object.entries(values).filter(([k]) => k !== xSpec.id && k !== ySpec.id),
  );
  const grid = useMemo(() => {
    const g = new Float64Array(NX * NY);
    for (let iy = 0; iy < NY; iy++) {
      const yv = ySpec.min + ((ySpec.max - ySpec.min) * iy) / (NY - 1);
      for (let ix = 0; ix < NX; ix++) {
        const xv = xSpec.min + ((xSpec.max - xSpec.min) * ix) / (NX - 1);
        g[iy * NX + ix] = design.power({
          ...values,
          [xSpec.id]: xv,
          [ySpec.id]: yv,
        });
      }
    }
    return g;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design, xSpec, ySpec, otherKey]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);
    const cw = PW / NX;
    const ch = PH / NY;
    const px = (ix: number) => M.left + ix * cw;
    const py = (iy: number) => M.top + (NY - 1 - iy) * ch;

    // Cells.
    for (let iy = 0; iy < NY; iy++) {
      for (let ix = 0; ix < NX; ix++) {
        ctx.fillStyle = shade(grid[iy * NX + ix], target);
        ctx.fillRect(px(ix), py(iy), cw + 0.6, ch + 0.6);
      }
    }

    // White edge exactly where the target power is crossed.
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let iy = 0; iy < NY; iy++) {
      for (let ix = 0; ix < NX; ix++) {
        const ok = grid[iy * NX + ix] >= target;
        if (ix + 1 < NX && ok !== grid[iy * NX + ix + 1] >= target) {
          ctx.moveTo(px(ix + 1), py(iy));
          ctx.lineTo(px(ix + 1), py(iy) + ch);
        }
        if (iy + 1 < NY && ok !== grid[(iy + 1) * NX + ix] >= target) {
          ctx.moveTo(px(ix), py(iy));
          ctx.lineTo(px(ix) + cw, py(iy));
        }
      }
    }
    ctx.stroke();

    // Axis ticks and labels.
    ctx.fillStyle = "#6b7078";
    ctx.font = '10.5px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    for (let t = 0; t <= 4; t++) {
      const xv = xSpec.min + ((xSpec.max - xSpec.min) * t) / 4;
      ctx.fillText(fmt(xSpec, xv), M.left + (PW * t) / 4, H - M.bottom + 18);
    }
    ctx.textAlign = "right";
    for (let t = 0; t <= 4; t++) {
      const yv = ySpec.min + ((ySpec.max - ySpec.min) * t) / 4;
      ctx.fillText(
        fmt(ySpec, yv),
        M.left - 8,
        M.top + PH - (PH * t) / 4 + 4,
      );
    }
    ctx.textAlign = "center";
    ctx.fillText(xSpec.label, M.left + PW / 2, H - 8);
    ctx.save();
    ctx.translate(16, M.top + PH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(ySpec.label, 0, 0);
    ctx.restore();

    // Legend: power 0 → 1 through the same shading.
    const lx = W - M.right + 34;
    const lw = 16;
    for (let i = 0; i < 60; i++) {
      const p = i / 59;
      ctx.fillStyle = shade(p, target);
      ctx.fillRect(lx, M.top + PH - ((i + 1) * PH) / 60, lw, PH / 60 + 0.5);
    }
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.5;
    const ty = M.top + PH * (1 - target);
    ctx.beginPath();
    ctx.moveTo(lx, ty);
    ctx.lineTo(lx + lw, ty);
    ctx.stroke();
    ctx.fillStyle = "#6b7078";
    ctx.textAlign = "left";
    ctx.fillText("0%", lx + lw + 5, M.top + PH + 4);
    ctx.fillText("100%", lx + lw + 5, M.top + 4);
    ctx.fillText(`${Math.round(target * 100)}%`, lx + lw + 5, ty + 4);
    ctx.textAlign = "left";
    ctx.fillText("power", lx, M.top - 5);

    // Marker for the current settings, if on the map.
    const cx = values[xSpec.id];
    const cy = values[ySpec.id];
    if (
      cx >= xSpec.min &&
      cx <= xSpec.max &&
      cy >= ySpec.min &&
      cy <= ySpec.max
    ) {
      const mx = M.left + ((cx - xSpec.min) / (xSpec.max - xSpec.min)) * PW;
      const my = M.top + (1 - (cy - ySpec.min) / (ySpec.max - ySpec.min)) * PH;
      ctx.beginPath();
      ctx.arc(mx, my, 5, 0, 2 * Math.PI);
      ctx.fillStyle = "#b45309";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, [grid, target, xSpec, ySpec, values]);

  const locate = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) * W) / rect.width;
    const sy = ((e.clientY - rect.top) * H) / rect.height;
    if (sx < M.left || sx > W - M.right || sy < M.top || sy > M.top + PH) {
      return null;
    }
    const fx = (sx - M.left) / PW;
    const fy = 1 - (sy - M.top) / PH;
    const xv = xSpec.min + fx * (xSpec.max - xSpec.min);
    const yv = ySpec.min + fy * (ySpec.max - ySpec.min);
    const ix = Math.min(NX - 1, Math.floor(fx * NX));
    const iy = Math.min(NY - 1, Math.floor(fy * NY));
    return { xv, yv, p: grid[iy * NX + ix] };
  };

  const snap = (spec: ParamSpec, v: number) =>
    Math.min(spec.max, Math.max(spec.min, Math.round(v / spec.step) * spec.step));

  const chooseX = (id: string) => {
    if (id === yId) setYId(xId);
    setXId(id);
  };
  const chooseY = (id: string) => {
    if (id === xId) setXId(yId);
    setYId(id);
  };

  return (
    <div className="sensmap-body">
      <div className="sensmap-axes">
        <label>
          across{" "}
          <select value={xSpec.id} onChange={(e) => chooseX(e.target.value)}>
            {numeric.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          and{" "}
          <select value={ySpec.id} onChange={(e) => chooseY(e.target.value)}>
            {numeric.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <canvas
        ref={canvasRef}
        style={{ width: "100%", maxWidth: W, display: "block" }}
        onMouseMove={(e) => setHover(locate(e))}
        onMouseLeave={() => setHover(null)}
        onClick={(e) => {
          const at = locate(e);
          if (!at) return;
          onAdopt({
            [xSpec.id]: snap(xSpec, at.xv),
            [ySpec.id]: snap(ySpec, at.yv),
          });
        }}
      />
      <p className="sensmap-readout">
        {hover
          ? `${xSpec.label} ${fmt(xSpec, hover.xv)} · ${ySpec.label} ${fmt(ySpec, hover.yv)} → power ${(hover.p * 100).toFixed(0)}%`
          : "Warm is underpowered, teal is adequately powered; the white edge is the target. Hover to read a point, click to adopt it."}
      </p>
    </div>
  );
}
