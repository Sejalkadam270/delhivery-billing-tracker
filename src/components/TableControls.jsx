// Toolbar, price-range buttons and table cell shared by every billing table.
import { ZONES } from "../lib/rateCard.js";
import ExportMenu from "./ExportMenu.jsx";

// Lower bounds start just above the previous range so no AWB is in two.
export const RANGES = [
  { label: "All", min: "", max: "" },
  { label: "₹0–100", min: "0", max: "100" },
  { label: "₹100–300", min: "100.01", max: "300" },
  { label: "₹300–500", min: "300.01", max: "500" },
  { label: "₹500+", min: "500.01", max: "" },
];

/** A blank min or max means no limit on that side. */
export const inRange = (value, min, max) =>
  (min === "" || (value != null && value >= Number(min))) &&
  (max === "" || (value != null && value <= Number(max)));

export function Cell({ column, row, onSelect }) {
  const v = row[column.key];
  const text = column.fmt(v);
  if (column.key === "status" && text) {
    return <span className={`pill pill-${String(v).toLowerCase().replace(/[^a-z]/g, "")}`}>{text}</span>;
  }
  if (column.key === "product" && row.autoMatched) {
    return (
      <>
        {text} <span className="auto-tag" title={`Billing sheet: ${row.item}`}>Auto-matched</span>
        <span className="auto-from">from "{row.item}"</span>
      </>
    );
  }
  // Only compared shipments have a calculation to open.
  if (column.key === "awb" && onSelect) {
    return (
      <button className="awb" onClick={() => onSelect(row)} title="Show how this is calculated">
        {text}
      </button>
    );
  }
  return text;
}

/**
 * price: { label, hint, min, max, setMin, setMax, countIn(min, max) }
 * children: extra controls placed before the row count.
 */
export default function TableControls({
  placeholder, search, setSearch, zone, setZone, statuses, status, setStatus, price, count, exportItems, children,
}) {
  const { label, hint, min, max, setMin, setMax, countIn } = price;
  const set = (lo, hi) => {
    setMin(lo);
    setMax(hi);
  };

  return (
    <>
      <div className="toolbar">
        <div className="search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input placeholder={placeholder} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select value={zone} onChange={(e) => setZone(e.target.value)}>
          <option value="">All zones</option>
          {ZONES.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <div className="range" title={hint}>
          <span className="range-label">{label}</span>
          <span className="rs">₹</span>
          <input type="number" min="0" placeholder="min" value={min} onChange={(e) => setMin(e.target.value)} aria-label={`Minimum ${label}`} />
          <span className="dash">–</span>
          <span className="rs">₹</span>
          <input type="number" min="0" placeholder="max" value={max} onChange={(e) => setMax(e.target.value)} aria-label={`Maximum ${label}`} />
          {(min !== "" || max !== "") && (
            <button className="clear" onClick={() => set("", "")} aria-label={`Clear ${label} filter`}>✕</button>
          )}
        </div>
        {children}
        <span className="count">{count} rows</span>
        <ExportMenu items={exportItems} />
      </div>

      <div className="range-buttons">
        <span className="range-label">{label}:</span>
        {RANGES.map((r) => (
          <button key={r.label} className={min === r.min && max === r.max ? "active" : ""} onClick={() => set(r.min, r.max)}>
            {r.label} <span className="n">{countIn(r.min, r.max)}</span>
          </button>
        ))}
      </div>
    </>
  );
}
