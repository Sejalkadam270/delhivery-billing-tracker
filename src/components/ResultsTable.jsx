import { useMemo, useState } from "react";
import { COLUMNS } from "../lib/columns.js";
import { ZONES } from "../lib/rateCard.js";
import { exportCSV, exportExcel, exportPDF, exportWord } from "../lib/exporters.js";
import ExportMenu from "./ExportMenu.jsx";

function Cell({ column, row, onSelect }) {
  const v = row[column.key];
  const text = column.fmt(v);
  if (column.key === "status" && text) {
    return <span className={`pill pill-${String(v).toLowerCase().replace(/[^a-z]/g, "")}`}>{text}</span>;
  }
  if (column.key === "awb") {
    return (
      <button className="awb" onClick={() => onSelect(row)} title="Show how this is calculated">
        {text}
      </button>
    );
  }
  return text;
}

export default function ResultsTable({ rows, stats, onSelect }) {
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("");
  const [status, setStatus] = useState("");
  const [onlyOver, setOnlyOver] = useState(true);
  const [sort, setSort] = useState({ key: "diffTotal", dir: -1 });

  const statuses = useMemo(() => [...new Set(rows.map((r) => r.status))].sort(), [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (!onlyOver || r.overcharged) &&
        (!q || r.awb.includes(q) || r.product.toLowerCase().includes(q)) &&
        (!zone || r.zone === zone) &&
        (!status || r.status === status)
    );
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [rows, search, zone, status, onlyOver, sort]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }));

  const exportStats = {
    ...stats,
    overcharged: visible.filter((r) => r.overcharged).length,
    extraFreight: visible.reduce((s, r) => s + Math.max(0, r.diffFreight), 0),
    extraTotal: visible.reduce((s, r) => s + Math.max(0, r.diffTotal || 0), 0),
  };

  return (
    <section className="panel results">
      <h2 className="panel-title">
        All Billing Records <span className="muted">({stats.overcharged} overcharged rows)</span>
      </h2>
      <div className="toolbar">
        <div className="search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input placeholder="Search AWB or product..." value={search} onChange={(e) => setSearch(e.target.value)} />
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
        <label className="switch">
          <input type="checkbox" checked={onlyOver} onChange={(e) => setOnlyOver(e.target.checked)} />
          <span className="track" />
          Show overcharged only
        </label>
        <span className="count">{visible.length} rows</span>
        <ExportMenu
          items={[
            { label: "CSV", run: () => exportCSV(visible) },
            { label: "Excel", run: () => exportExcel(visible) },
            { label: "PDF", run: () => exportPDF(visible, exportStats) },
            { label: "Word", run: () => exportWord(visible, exportStats) },
          ]}
        />
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.key} onClick={() => toggleSort(c.key)} className={c.numeric ? "num" : ""}>
                  {c.label}
                  {sort.key === c.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.awb} className={r.overcharged ? "" : "ok"}>
                {COLUMNS.map((c) => {
                  const v = r[c.key];
                  const cls = [c.numeric ? "num" : "", c.diff && v > 0 ? "pos" : "", c.diff && v < 0 ? "neg" : ""]
                    .filter(Boolean)
                    .join(" ");
                  return (
                    <td key={c.key} className={cls}>
                      <Cell column={c} row={r} onSelect={onSelect} />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 && <div className="empty">No rows match.</div>}
      </div>
    </section>
  );
}
