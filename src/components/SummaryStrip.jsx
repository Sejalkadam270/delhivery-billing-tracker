import { useRef, useState } from "react";

const inr = (n) => "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => n.toLocaleString("en-IN");
const time = (iso) => new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

/** One line with the billing file, the CRM sync and the headline numbers. Accepts a dropped file. */
export default function SummaryStrip({ billing, onFile, crm, onSync, stats }) {
  const input = useRef(null);
  const [drag, setDrag] = useState(false);
  const handle = (files) => files && files[0] && onFile(files[0]);
  const loading = crm.state === "loading";

  const figures = [
    { id: "awbs", label: "Total AWBs", value: billing ? num(billing.rows.length) : "—" },
    { id: "matched", label: "Matched", value: stats ? num(stats.matched) : "—" },
    { id: "over", label: "Overcharged", value: stats ? num(stats.overcharged) : "—", red: true },
    { id: "freight", label: "Extra freight", value: stats ? inr(stats.extraFreight) : "—" },
    { id: "diff", label: "Total diff", value: stats ? inr(stats.extraTotal) : "—" },
  ];

  return (
    <section
      className={`panel strip ${drag ? "drag" : ""}`}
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
      <div className="strip-block">
        {billing ? (
          <>
            <strong>{billing.name} · {num(billing.rows.length)} AWBs</strong>
            <span className="strip-sub">
              <span className="tick">✓</span>
              <button className="link-btn" onClick={() => input.current.click()}>Replace file</button>
            </span>
          </>
        ) : (
          <>
            <button className="primary" onClick={() => input.current.click()}>Upload billing sheet</button>
            <span className="strip-sub">or drop a CSV / Excel file here</span>
          </>
        )}
      </div>

      <div className="strip-block">
        <strong>
          Zoho CRM{crm.state === "ok" && ` · ${num(crm.products.length)} products`}
        </strong>
        <span className="strip-sub">
          <button className="link-btn" onClick={onSync} disabled={loading}>
            ⟳ {loading ? "Syncing…" : "Sync from CRM"}
          </button>
          {crm.state === "ok" && <span>(Last synced: {time(crm.fetchedAt)})</span>}
        </span>
        {crm.state === "error" && <span className="crm-error">{crm.error}</span>}
      </div>

      <div className="figures">
        {figures.map((f) => (
          <div key={f.label} className={`figure figure-${f.id}`}>
            <strong className={f.red ? "red" : ""}>{f.value}</strong>
            <span>{f.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
