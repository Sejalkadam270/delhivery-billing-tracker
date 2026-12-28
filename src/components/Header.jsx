const time = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export default function Header({ crm, onSync }) {
  const loading = crm.state === "loading";
  const badge =
    crm.state === "ok"
      ? { cls: "ok", text: "Connected to Zoho CRM" }
      : crm.state === "error"
        ? { cls: "bad", text: "Zoho CRM not connected" }
        : { cls: "wait", text: "Connecting to Zoho CRM…" };

  return (
    <header className="topbar">
      <div className="brand">
        <span className="logo" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <path d="M8 9h8M8 13h5M8 17h3" />
          </svg>
        </span>
        <strong>Delhivery Billing Tracker</strong>
      </div>
      <nav className="tabs">
        <span className="tab active">Dashboard</span>
      </nav>
      <div className="topbar-right">
        <span className={`conn ${badge.cls}`}>
          <i /> <span className="conn-long">{badge.text}</span>
          <span className="conn-short">{{ ok: "Connected", bad: "Not connected", wait: "Connecting…" }[badge.cls]}</span>
        </span>
        {crm.state === "ok" && <span className="synced">Last synced: {time(crm.fetchedAt)}</span>}
        <button className="icon-btn" onClick={onSync} disabled={loading} title="Sync from CRM" aria-label="Sync from CRM">
          <svg className={loading ? "spin" : ""} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
          </svg>
        </button>
      </div>
    </header>
  );
}
