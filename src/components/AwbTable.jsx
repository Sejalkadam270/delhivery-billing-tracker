import { useEffect, useMemo, useState } from "react";
import { COLUMNS, MULTIPLE_COLUMNS } from "../lib/columns.js";
import { ZONES } from "../lib/rateCard.js";
import { servicesFor } from "../lib/calc.js";
import { exportCSV, exportExcel, exportPDF, exportWord } from "../lib/exporters.js";
import { exportClaimsCSV, exportClaimsExcel, exportClaimsPDF, exportClaimsWord } from "../lib/claims.js";
import ExportMenu from "./ExportMenu.jsx";
import AwbCards from "./AwbCards.jsx";
import { useCompact } from "../lib/useCompact.js";
import { Cell, inRange, RANGES } from "./TableControls.jsx";

const PAGE_SIZE = 25;
const column = (key, label) => ({ ...COLUMNS.find((c) => c.key === key), ...(label && { label }) });

// On-screen columns. Downloads use the claim format in lib/claims.js.
const SCREEN = [
  column("awb", "AWB No."),
  column("date", "Pickup Date"),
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
  const compact = useCompact();

  // Every AWB in one list. Shipments that were not compared have no rate-card values.
  const groups = useMemo(() => {
    const matched = result.rows.map((r, rowIndex) => ({ ...r, rowIndex, category: "Matched" }));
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

  // Search, zone and status; the price range is applied separately.
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (r) =>
        (!q ||
          r.awb.toLowerCase().includes(q) ||
          String(r.product || "").toLowerCase().includes(q) ||
          String(r.item || "").toLowerCase().includes(q) ||
          String(r.status || "").toLowerCase().includes(q)) &&
        (!zone || String(r.zone).trim().toUpperCase() === zone) &&
        (!status || r.status === status);
  }, [search, zone, status]);

  const visible = useMemo(() => {
    const list = source.filter((r) => matches(r) && inRange(r[priceKey], min, max));
    const { key, dir } = sort;
    return list.sort((a, b) => {
      const x = a[key], y = b[key];
      const noX = x == null || x === "", noY = y == null || y === "";
      if (noX || noY) return noX - noY; // blanks last
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * dir;
    });
  }, [source, matches, priceKey, min, max, sort]);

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

  const selects = (
    <>
      <select value={zone} onChange={(e) => setZone(e.target.value)} aria-label="Zone">
        <option value="">All zones</option>
        {ZONES.map((z) => (
          <option key={z}>{z}</option>
        ))}
      </select>
      <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
        <option value="">All statuses</option>
        {statuses.map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
    </>
  );

  // Downloads contain every filtered row, not only the current page.
  // They use the Delhivery claim format: overcharged shipments, then those not in CRM.
  // The Multiple Products list has no single weight or size to claim, so it keeps the plain list.
  function exportClaims(claimRun, listRun, isDocument) {
    if (tab === "multiple") {
      const opts = {
        columns: MULTIPLE_COLUMNS,
        name: "multiple",
        title: `Delhivery Billing Tracker - ${tabLabel}`,
        summary: `Shipments: ${visible.length} | Billed total: Rs ${visible.reduce((s, r) => s + (r.billedTotal || 0), 0).toFixed(2)}`,
      };
      return isDocument ? listRun(visible, null, opts) : listRun(visible, opts);
    }
    if (tab === "unmatched") return claimRun(null, visible);
    return claimRun(visible.filter((r) => r.overcharged), groups.unmatched.filter(matches));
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
          <button className={`filter-btn ${min !== "" || max !== "" || (compact && (zone || status)) ? "on" : ""}`} onClick={() => setFilterOpen(!filterOpen)} aria-expanded={filterOpen}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 4h18l-7 8v6l-4 2v-8z" />
            </svg>
            <span className="filter-text">Filter</span>
          </button>
          {filterOpen && (
            <>
              <div className="backdrop" onClick={() => setFilterOpen(false)} />
              <div className="popover">
                {compact && (
                  <>
                    <strong>Zone and status</strong>
                    <div className="pop-selects">{selects}</div>
                    <strong>Sort by</strong>
                    <select
                      value={`${sort.key}:${sort.dir}`}
                      onChange={(e) => {
                        const [key, dir] = e.target.value.split(":");
                        setSort({ key, dir: Number(dir) });
                      }}
                      aria-label="Sort by"
                    >
                      <option value="diffTotal:-1">Overcharge: high to low</option>
                      <option value="diffTotal:1">Overcharge: low to high</option>
                      <option value="billedTotal:-1">Billed total: high to low</option>
                      <option value="billedTotal:1">Billed total: low to high</option>
                      <option value="date:-1">Pickup date: newest first</option>
                      <option value="date:1">Pickup date: oldest first</option>
                    </select>
                  </>
                )}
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

        {!compact && (
          <>
            {selects}
            <label className="switch">
              <input type="checkbox" checked={tab === "over"} onChange={(e) => changeTab(e.target.checked ? "over" : "all")} />
              <span className="track" />
              Show overcharged only
            </label>
          </>
        )}
        <ExportMenu
          label={compact ? "Export" : undefined}
          items={[
            { label: "CSV", run: () => exportClaims(exportClaimsCSV, exportCSV) },
            { label: "Excel", run: () => exportClaims(exportClaimsExcel, exportExcel) },
            { label: "PDF", run: () => exportClaims(exportClaimsPDF, exportPDF, true) },
            { label: "Word", run: () => exportClaims(exportClaimsWord, exportWord, true) },
          ]}
        />
      </div>

      <div className="stack">
        <section className={compact ? "awb-list" : "panel awb-table"}>
          {compact ? (
            <>
              <AwbCards rows={shown} onSelect={onSelect} />
              {visible.length === 0 && <div className="empty">No rows match.</div>}
            </>
          ) : (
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
          )}

          {compact ? (
            <div className="pager">
              <span>Page {current} of {pages}</span>
              <span className="pages">
                <button onClick={() => setPage(current - 1)} disabled={current === 1}>‹ Previous</button>
                <button className="next" onClick={() => setPage(current + 1)} disabled={current === pages}>Next ›</button>
              </span>
            </div>
          ) : (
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
          )}
        </section>
      </div>
    </>
  );
}
