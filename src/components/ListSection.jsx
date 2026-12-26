import { useMemo, useState } from "react";
import { exportCSV, exportExcel } from "../lib/exporters.js";

/** Collapsible, searchable list of billing rows (multiple-product / not-in-CRM). */
export default function ListSection({ title, note, rows, columns, exportName }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.awb.includes(q) || (r.item || "").toLowerCase().includes(q)) : rows;
  }, [rows, search]);

  return (
    <section className="list-section">
      <h2 className="toggle" onClick={() => setOpen(!open)}>
        {open ? "▾" : "▸"} {title} <span className="badge">{rows.length}</span>
      </h2>
      {open && (
        <>
          {note && <p className="note">{note}</p>}
          <div className="toolbar">
            <input placeholder="Search AWB or item" value={search} onChange={(e) => setSearch(e.target.value)} />
            <span className="count">{visible.length} rows</span>
            <div className="exports">
              Export:
              <button onClick={() => exportCSV(visible, { columns, name: exportName })}>CSV</button>
              <button onClick={() => exportExcel(visible, { columns, name: exportName })}>Excel</button>
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.key} className={c.numeric ? "num" : ""}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.awb}>
                    {columns.map((c) => (
                      <td key={c.key} className={c.numeric ? "num" : ""}>
                        {c.fmt(r[c.key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && <div className="empty">No rows.</div>}
          </div>
        </>
      )}
    </section>
  );
}
