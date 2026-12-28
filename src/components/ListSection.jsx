import { useMemo, useState } from "react";
import { exportCSV, exportExcel, exportPDF, exportWord } from "../lib/exporters.js";
import TableControls, { Cell, inRange } from "./TableControls.jsx";

/** Collapsible list of billing rows that were not compared (multiple-product / not-in-CRM). */
export default function ListSection({ title, note, rows, columns, exportName }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("");
  const [status, setStatus] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [sort, setSort] = useState({ key: "billedTotal", dir: -1 });

  const statuses = useMemo(() => [...new Set(rows.map((r) => r.status))].sort(), [rows]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter(
      (r) =>
        (!q || r.awb.includes(q) || (r.item || "").toLowerCase().includes(q)) &&
        (!zone || String(r.zone).trim().toUpperCase() === zone) &&
        (!status || r.status === status) &&
        inRange(r.billedTotal, min, max)
    );
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null) return 1;
      if (y == null) return -1;
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [rows, search, zone, status, min, max, sort]);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }));

  const doc = () => ({
    columns,
    name: exportName,
    title: `Delhivery Billing Tracker - ${title}`,
    summary: `Shipments: ${visible.length} | Billed total: Rs ${visible.reduce((s, r) => s + (r.billedTotal || 0), 0).toFixed(2)}`,
  });

  return (
    <section className="list-section">
      <h2 className="toggle" onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} {title} <span className="badge">{rows.length}</span>
      </h2>
      {open && (
        <>
          {note && <p className="note">{note}</p>}
          <TableControls
            placeholder="Search AWB or item..."
            search={search}
            setSearch={setSearch}
            zone={zone}
            setZone={setZone}
            statuses={statuses}
            status={status}
            setStatus={setStatus}
            price={{
              label: "Billed total",
              hint: "Filter by the billed total",
              min,
              max,
              setMin,
              setMax,
              countIn: (lo, hi) => rows.filter((r) => inRange(r.billedTotal, lo, hi)).length,
            }}
            count={visible.length}
            exportItems={[
              { label: "CSV", run: () => exportCSV(visible, doc()) },
              { label: "Excel", run: () => exportExcel(visible, doc()) },
              { label: "PDF", run: () => exportPDF(visible, null, doc()) },
              { label: "Word", run: () => exportWord(visible, null, doc()) },
            ]}
          />
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} onClick={() => toggleSort(c.key)} className={c.numeric ? "num" : ""}>
                      {c.label}
                      {sort.key === c.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => (
                  <tr key={`${r.awb}-${i}`}>
                    {columns.map((c) => (
                      <td key={c.key} className={c.numeric ? "num" : ""}>
                        <Cell column={c} row={r} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && <div className="empty">No rows match.</div>}
          </div>
        </>
      )}
    </section>
  );
}
