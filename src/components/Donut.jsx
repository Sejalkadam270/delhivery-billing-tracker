/** SVG donut chart. `segments` = [{ label, value, color }]; the centre shows `big` over `small`. */
export default function Donut({ segments, big, small, size = 150, stroke = 22 }) {
  const mid = size / 2;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const live = segments.filter((s) => s.value > 0);
  const total = live.reduce((sum, s) => sum + s.value, 0);
  let offset = 0;

  return (
    <div className="donut" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img">
        <circle cx={mid} cy={mid} r={r} fill="none" stroke="#eef0f5" strokeWidth={stroke} />
        {live.map((s) => {
          const len = (s.value / total) * c;
          const el = (
            <circle
              key={s.label}
              cx={mid}
              cy={mid}
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={stroke}
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform={`rotate(-90 ${mid} ${mid})`}
            >
              <title>{`${s.label}: ${s.value.toLocaleString("en-IN")}`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
      </svg>
      <div className="donut-center">
        <strong>{big}</strong>
        <span>{small}</span>
      </div>
    </div>
  );
}
