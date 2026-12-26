import { useRef, useState } from "react";
import Donut from "./Donut.jsx";

const inr = (n) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => n.toLocaleString("en-IN");
const clock = (iso) => new Date(iso).toLocaleTimeString("en-IN");

const C = {
  matched: "#6366f1",
  multiple: "#2bb3ac",
  missing: "#f5b942",
  withWeight: "#4fc79a",
  noWeight: "#6aa8f0",
  freight: "#f0686b",
  fees: "#f7c05a",
};

function Stat({ color, label, value }) {
  return (
    <div className="stat">
      <span className="stat-label">
        {color && <i style={{ background: color }} />}
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}

function BillingCard({ billing, stats, onFile }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const handle = (files) => files && files[0] && onFile(files[0]);

  const total = billing ? billing.rows.length : 0;
  const segments = stats
    ? [
        { label: "Matched", value: stats.matched, color: C.matched },
        { label: "Multiple products", value: stats.multipleHigh + stats.multipleLow, color: C.multiple },
        { label: "Not in CRM", value: stats.unmatched, color: C.missing },
      ]
    : [{ label: "AWBs", value: total, color: "#c9cdd8" }];

  return (
    <section
      className={`panel overview ${drag ? "drag" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        handle(e.dataTransfer.files);
      }}
    >
      <h2>Billing Sheet Overview</h2>
      <input
        ref={input}
        type="file"
        hidden
        accept=".csv,.xlsx,.xls"
        onChange={(e) => {
          handle(e.target.files);
          e.target.value = "";
        }}
      />
      <div className="overview-body">
        <Donut segments={segments} big={num(total)} small="AWBs" />
        {billing ? (
          <div className="overview-info">
            <div className="file-name" title={billing.name}>{billing.name}</div>
            <div className="loaded"><span className="tick">✓</span> loaded</div>
            {stats ? (
              <div className="stats">
                <Stat color={C.matched} label="Matched" value={num(stats.matched)} />
                <Stat color={C.multiple} label="Multiple products" value={num(stats.multipleHigh + stats.multipleLow)} />
                <Stat color={C.missing} label="Not in CRM" value={num(stats.unmatched)} />
              </div>
            ) : (
              <div className="muted-line">Waiting for CRM products…</div>
            )}
            <button className="link-btn" onClick={() => input.current.click()}>Replace file</button>
          </div>
        ) : (
          <div className="overview-info">
            <div className="muted-line">Drop the billing CSV / Excel here (item shipped, charged weight, zone, status, charges, total).</div>
            <button className="primary" onClick={() => input.current.click()}>Upload billing sheet</button>
          </div>
        )}
      </div>
    </section>
  );
}

function CrmCard({ crm, onFetch }) {
  const loading = crm.state === "loading";
  const ok = crm.state === "ok";
  const withWeight = ok ? crm.products.filter((p) => p.weight > 0).length : 0;
  const noWeight = ok ? crm.products.length - withWeight : 0;
  const segments = [
    { label: "With weight", value: withWeight, color: C.withWeight },
    { label: "No weight", value: noWeight, color: C.noWeight },
  ];

  return (
    <section className="panel overview">
      <h2>Zoho CRM Sync Status</h2>
      <div className="overview-body">
        <Donut segments={segments} big={ok ? num(crm.products.length) : "—"} small="products" />
        <div className="overview-info">
          {ok && (
            <>
              <div className="big-num">{num(crm.products.length)}</div>
              <div className="muted-line">Fetched at {clock(crm.fetchedAt)}</div>
              {noWeight > 0 && <div className="muted-line warn">{noWeight} without a weight</div>}
            </>
          )}
          {loading && <div className="muted-line">Fetching products…</div>}
          {crm.state === "error" && <div className="crm-error">{crm.error}</div>}
          {crm.state === "idle" && <div className="muted-line">Not fetched yet</div>}
          <button className="outline" onClick={onFetch} disabled={loading}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={loading ? "spin" : ""}>
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            {ok ? "Sync from CRM" : "Fetch from CRM"}
          </button>
        </div>
      </div>
    </section>
  );
}

function DiscrepancyCard({ stats }) {
  const fees = stats ? Math.max(0, stats.extraTotal - stats.extraFreight) : 0;
  const segments = [
    { label: "Extra freight", value: stats ? stats.extraFreight : 0, color: C.freight },
    { label: "Extra DPH, peak & GST", value: fees, color: C.fees },
  ];
  return (
    <section className="panel overview">
      <h2>Billing Discrepancies</h2>
      <div className="overview-body">
        <Donut segments={segments} big={stats ? num(stats.overcharged) : "—"} small="overcharged" />
        <div className="overview-info">
          <div className="big-num">{stats ? inr(stats.extraTotal) : "—"}</div>
          <div className="muted-line">Total diff (incl. GST)</div>
          <div className="stats split">
            <div className="stat">
              <strong className="red">{stats ? inr(stats.extraFreight) : "—"}</strong>
              <span className="muted-line">Extra freight billed</span>
            </div>
            <div className="stat">
              <span className="badge-amber">{stats ? num(stats.overcharged) : "—"}</span>
              <span className="muted-line">Overcharged AWBs</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Overview({ billing, onFile, crm, onFetch, stats }) {
  return (
    <div className="overview-row">
      <BillingCard billing={billing} stats={stats} onFile={onFile} />
      <CrmCard crm={crm} onFetch={onFetch} />
      <DiscrepancyCard stats={stats} />
    </div>
  );
}
