import { useEffect, useMemo, useState } from "react";
import { COLUMNS, MULTIPLE_COLUMNS, UNMATCHED_COLUMNS } from "../lib/columns.js";
import { ZONES } from "../lib/rateCard.js";
import { servicesFor } from "../lib/calc.js";
import { exportCSV, exportExcel, exportPDF, exportWord } from "../lib/exporters.js";
import ExportMenu from "./ExportMenu.jsx";
import { Cell, inRange, RANGES } from "./TableControls.jsx";

const PAGE_SIZE = 25;
const column = (key, label) => ({ ...COLUMNS.find((c) => c.key === key), ...(label && { label }) });

// On-screen columns. Exports keep the full column sets from lib/columns.js.
const SCREEN = [
  column("awb", "AWB No."),
  column("product"),
  column("status"),
  column("chargeType"),
  column("zone"),
  column("chargedWeight", "Charged Wt (g)"),
  column("declaredWeight", "CRM Wt (g)"),
  column("weightDiff", "Wt Diff (g)"),
  column("billedFreight", "Billed Freight"),
  column("cardCharged", "Card @ Charged"),
  column("cardDeclared", "Card @ CRM"),
  column("slabDeclared", "Slab"),
  column("diffFreight", "Freight Diff"),
  column("billedTotal", "Total"),
  column("diffTotal", "Total Diff"),
];

const ALL_EXPORT = [{ key: "category", label: "Category", fmt: (v) => v || "" }, ...COLUMNS];

/** Page numbers with "…" gaps: 1 2 3 … 46 */
function pageList(current, total) {
  const keep = [...new Set([1, current - 1, current, current + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return keep.flatMap((p, i) => (i && p - keep[i - 1] > 1 ? ["gap" + p, p] : [p]));
}

export default function AwbTable({ result, onSelect }) {
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [zone, setZone] = useState("");
  const [status, setStatus] = useState("");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState({ key: "diffTotal", dir: -1 });
  const [page, setPage] = useState(1);

  // Every AWB in one list. Shipments that were not compared have no rate-card values.
  const groups = useMemo(() => {
    const matched = result.rows.map((r) => ({ ...r, category: "Matched" }));
    const extend = (list, category) =>
      list.map((r) => ({ ...r, category, product: r.item, chargeType: servicesFor(r.status).join(" + ") }));
    const multiple = extend([...result.multipleHigh, ...result.multipleLow], "Multiple products");
    const unmatched = extend(result.unmatched, "Not found in CRM");
    return {
      all: [...matched, ...multiple, ...unmatched],
      over: matched.filter((r) => r.overcharged),
      matched,
      multiple,
      unmatched,
    };
  }, [result]);

  const TABS = [
    { id: "all", label: "All AWBs" },
    { id: "over", label: "Overcharged", dot: true },
    { id: "matched", label: "Matched" },
    { id: "multiple", label: "Multiple Products" },
    { id: "unmatched", label: "Not Found in CRM" },
  ];

  // Multiple / not-in-CRM shipments have no overcharge, so their price filter uses the billed total.
  const compared = tab !== "multiple" && tab !== "unmatched";
  const priceKey = compared ? "diffTotal" : "billedTotal";
  const priceLabel = compared ? "Overcharge" : "Billed total";

  const source = groups[tab];
  const statuses = useMemo(() => [...new Set(groups.all.map((r) => r.status))].sort(), [groups]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = source.filter(
      (r) =>
        (!q ||
          r.awb.toLowerCase().includes(q) ||
          String(r.product || "").toLowerCase().includes(q) ||
          String(r.status || "").toLowerCase().includes(q)) &&
        (!zone || String(r.zone).trim().toUpperCase() === zone) &&
        (!status || r.status === status) &&
        inRange(r[priceKey], min, max)
    );
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null || y == null) return (x == null) - (y == null); // blanks last
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [source, search, zone, status, priceKey, min, max, sort]);

  useEffect(() => setPage(1), [tab, search, zone, status, min, max, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const shown = visible.slice(start, start + PAGE_SIZE);

  const changeTab = (id) => {
    setTab(id);
    setMin("");
    setMax("");
  };
  const setRange = (lo, hi) => {
    setMin(lo);
    setMax(hi);
  };
  const toggleSort = (key) => setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: -1 }));

  const tabLabel = TABS.find((t) => t.id === tab).label;

  // Exports contain every filtered row, not only the current page.
  function exportAs(run, isDocument) {
    const columns =
      tab === "multiple" ? MULTIPLE_COLUMNS : tab === "unmatched" ? UNMATCHED_COLUMNS : tab === "all" ? ALL_EXPORT : COLUMNS;
    const sum = (key) => visible.reduce((s, r) => s + Math.max(0, r[key] || 0), 0);
    const opts = {
      columns,
      name: { all: "all-awbs", over: "overcharged", matched: "matched", multiple: "multiple", unmatched: "not-in-crm" }[tab],
      title: `Delhivery Billing Tracker - ${tabLabel}`,
      summary: compared
        ? `Shipments: ${visible.length} | Extra freight: Rs ${sum("diffFreight").toFixed(2)} | Extra total: Rs ${sum("diffTotal").toFixed(2)}`
        : `Shipments: ${visible.length} | Billed total: Rs ${sum("billedTotal").toFixed(2)}`,
    };
    return isDocument ? run(visible, null, opts) : run(visible, opts);
  }

  return (
    <>
      <h2 className="table-title">
        {tabLabel} <span>({visible.length.toLocaleString("en-IN")} rows)</span>
      </h2>

      <div className="view-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : ""} onClick={() => changeTab(t.id)}>
            {t.dot && <i />}
            {t.label} ({groups[t.id].length.toLocaleString("en-IN")})
          </button>
        ))}
      </div>

      <div className="toolbar flat">
        <div className="search">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input placeholder="Search AWB No., product, or status..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>

        <div className="filter-menu">
          <button className={`filter-btn ${min !== "" || max !== "" ? "on" : ""}`} onClick={() => setFilterOpen(!filterOpen)} aria-expanded={filterOpen}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h18l-7 8v6l-4 2v-8z" />
            </svg>
            Filter
          </button>
          {filterOpen && (
            <>
              <div className="backdrop" onClick={() => setFilterOpen(false)} />
              <div className="popover">
                <strong>{priceLabel} (₹)</strong>
                <div className="range">
                  <span className="rs">₹</span>
                  <input type="number" min="0" placeholder="min" value={min} onChange={(e) => setMin(e.target.value)} aria-label={`Minimum ${priceLabel}`} />
                  <span className="dash">–</span>
                  <span className="rs">₹</span>
                  <input type="number" min="0" placeholder="max" value={max} onChange={(e) => setMax(e.target.value)} aria-label={`Maximum ${priceLabel}`} />
                </div>
                <div className="range-buttons">
                  {RANGES.map((r) => (
                    <button key={r.label} className={min === r.min && max === r.max ? "active" : ""} onClick={() => setRange(r.min, r.max)}>
                      {r.label} <span className="n">{source.filter((x) => inRange(x[priceKey], r.min, r.max)).length}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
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
          <input type="checkbox" checked={tab === "over"} onChange={(e) => changeTab(e.target.checked ? "over" : "all")} />
          <span className="track" />
          Show overcharged only
        </label>
        <ExportMenu
          items={[
            { label: "CSV", run: () => exportAs(exportCSV) },
            { label: "Excel", run: () => exportAs(exportExcel) },
            { label: "PDF", run: () => exportAs(exportPDF, true) },
            { label: "Word", run: () => exportAs(exportWord, true) },
          ]}
        />
      </div>

      <div className="stack">
        <section className="panel awb-table">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {SCREEN.map((c) => (
                    <th key={c.key} onClick={() => toggleSort(c.key)} className={c.numeric ? "num" : ""}>
                      {c.label}
                      {sort.key === c.key ? (sort.dir === 1 ? " ▲" : " ▼") : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((r, i) => (
                  <tr key={`${r.awb}-${start + i}`}>
                    {SCREEN.map((c) => {
                      const v = r[c.key];
                      const blank = v == null || v === "";
                      const cls = [c.numeric ? "num" : "", c.diff && v > 0 ? "pos" : "", blank ? "blank" : ""].filter(Boolean).join(" ");
                      return (
                        <td key={c.key} className={cls}>
                          {blank ? "—" : <Cell column={c} row={r} onSelect={r.category === "Matched" ? onSelect : undefined} />}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            {visible.length === 0 && <div className="empty">No rows match.</div>}
          </div>

          <div className="pager">
            <span>
              Showing {visible.length ? start + 1 : 0} - {start + shown.length} of {visible.length.toLocaleString("en-IN")} AWBs
            </span>
            <span className="pages">
              Page
              <button onClick={() => setPage(current - 1)} disabled={current === 1} aria-label="Previous page">‹</button>
              {pageList(current, pages).map((p) =>
                typeof p === "string" ? (
                  <span key={p}>…</span>
                ) : (
                  <button key={p} className={p === current ? "active" : ""} onClick={() => setPage(p)}>{p}</button>
                )
              )}
              <button onClick={() => setPage(current + 1)} disabled={current === pages} aria-label="Next page">›</button>
            </span>
          </div>
        </section>
      </div>
    </>
  );
}
