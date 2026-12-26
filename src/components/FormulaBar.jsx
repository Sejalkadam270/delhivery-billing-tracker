const FIELDS = [
  { key: "dphPct", label: "DPH (fuel)%", suffix: "%", step: 0.01 },
  { key: "peak", label: "Peak charge", prefix: "₹", step: 0.5 },
  { key: "gstPct", label: "GST", suffix: "%", step: 1 },
  { key: "multipleLimit", label: "Split at total", prefix: "₹", step: 10 },
];

/** Formula line with the editable rates (replaces the old Settings box). */
export default function FormulaBar({ value, onChange }) {
  return (
    <section className="formula">
      <div className="formula-text">
        <strong>Formula:</strong> Estimated total = (Card freight + DPH% + Peak) + GST
      </div>
      <div className="chips">
        {FIELDS.map((f) => (
          <label key={f.key} className="chip">
            {f.label}:
            {f.prefix && <span>{f.prefix}</span>}
            <input
              type="number"
              step={f.step}
              min="0"
              value={value[f.key]}
              style={{ width: `${String(value[f.key]).length + 0.6}ch` }}
              onChange={(e) => onChange({ ...value, [f.key]: Number(e.target.value) || 0 })}
            />
            {f.suffix && <span>{f.suffix}</span>}
          </label>
        ))}
      </div>
    </section>
  );
}
