import type { ParamSpec } from "../lib/design";

interface Props {
  spec: ParamSpec;
  value: number;
  onChange: (x: number) => void;
}

export function ParamControl({ spec, value, onChange }: Props) {
  if (spec.choices) {
    return (
      <div className="param">
        <div className="param-head">
          <label>{spec.label}</label>
        </div>
        <div className="segmented small">
          {spec.choices.map((c) => (
            <button
              key={c.value}
              className={value === c.value ? "active" : ""}
              onClick={() => onChange(c.value)}
            >
              {c.label}
            </button>
          ))}
        </div>
        {spec.hint && <div className="param-hint">{spec.hint}</div>}
      </div>
    );
  }

  const shown = spec.format ? spec.format(value) : String(value);
  // Strip float noise (0.05000000074...) before it reaches the input box.
  const clean = Number.parseFloat(value.toPrecision(10));

  return (
    <div className="param">
      <div className="param-head">
        <label htmlFor={`param-${spec.id}`}>{spec.label}</label>
        <input
          className="param-number"
          type="number"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={clean}
          onChange={(e) => {
            const x = Number(e.target.value);
            if (Number.isFinite(x)) onChange(x);
          }}
          aria-label={`${spec.label} (exact value)`}
        />
      </div>
      <input
        id={`param-${spec.id}`}
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={Math.min(spec.max, Math.max(spec.min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="param-foot">
        <span className="param-hint">{spec.hint}</span>
        <span className="param-value">{shown}</span>
      </div>
    </div>
  );
}
