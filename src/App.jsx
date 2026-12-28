import { useCallback, useEffect, useMemo, useState } from "react";
import Header from "./components/Header.jsx";
import SummaryStrip from "./components/SummaryStrip.jsx";
import FormulaBar from "./components/FormulaBar.jsx";
import AwbDetail from "./components/AwbDetail.jsx";
import AwbTable from "./components/AwbTable.jsx";
import ListSection from "./components/ListSection.jsx";
import RateCardView from "./components/RateCardView.jsx";
import { useCompact } from "./lib/useCompact.js";
import { readFileRows } from "./lib/fileReader.js";
import { readBilling } from "./lib/sheets.js";
import { buildProductMap } from "./lib/products.js";
import { compareShipments, DEFAULT_SETTINGS } from "./lib/calc.js";
import { MULTIPLE_COLUMNS } from "./lib/columns.js";

export default function App() {
  const compact = useCompact(); // tablet and phone: the list ends at the pager
  const [billing, setBilling] = useState(null); // { name, rows }
  const [crm, setCrm] = useState({ state: "idle", products: [], fetchedAt: null, error: "" });
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [error, setError] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(null);
  const closeDetail = useCallback(() => setSelectedIndex(null), []);

  async function loadBilling(file) {
    setError("");
    try {
      setSelectedIndex(null);
      setBilling({ name: file.name, rows: readBilling(await readFileRows(file)) });
    } catch (e) {
      setBilling(null);
      setError(e.message);
    }
  }

  async function fetchCrm() {
    setCrm((c) => ({ ...c, state: "loading", error: "" }));
    try {
      const res = await fetch("/api/products");
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Server error ${res.status}. Is the server running (npm start)?`);
      setCrm({ state: "ok", products: data.products, fetchedAt: data.fetchedAt, error: "" });
    } catch (e) {
      const msg = e instanceof TypeError ? "Cannot reach the server. Start it with: npm start" : e.message;
      setCrm((c) => ({ ...c, state: "error", error: msg }));
    }
  }

  useEffect(() => {
    fetchCrm();
  }, []);

  const productMap = useMemo(() => buildProductMap(crm.products), [crm.products]);

  const result = useMemo(
    () => (billing && crm.state === "ok" ? compareShipments(billing.rows, productMap, settings) : null),
    [billing, crm.state, productMap, settings]
  );

  // Look the row up by position (an AWB can repeat) so the panel follows changes to the rates.
  const selectedRow = result && selectedIndex != null ? result.rows[selectedIndex] : null;

  return (
    <div className="shell">
      <Header crm={crm} onSync={fetchCrm} />
      <main className="app">
      <SummaryStrip billing={billing} onFile={loadBilling} crm={crm} onSync={fetchCrm} stats={result && result.stats} />

      {error && <div className="error">{error}</div>}

      <FormulaBar value={settings} onChange={setSettings} />

      {result ? (
        <>
          <AwbTable result={result} onSelect={(r) => setSelectedIndex(r.rowIndex)} />
          {!compact && (
          <div className="stack sections">
          <ListSection
            title={`Multiple products / quantity: total above ₹${result.stats.multipleLimit}`}
            note="Shipments with more than one product or a quantity (x2, (2)…), billed total above the limit. Not compared yet."
            rows={result.multipleHigh}
            columns={MULTIPLE_COLUMNS}
            exportName="multiple-above-limit"
          />
          <ListSection
            title={`Multiple products / quantity: total ₹${result.stats.multipleLimit} or less`}
            note="Same kind of shipments, billed total at or below the limit. Not compared yet."
            rows={result.multipleLow}
            columns={MULTIPLE_COLUMNS}
            exportName="multiple-up-to-limit"
          />
          </div>
          )}
        </>
      ) : (
        <div className="empty">
          {crm.state === "ok" ? "Upload the billing sheet to see the comparison." : "Upload the billing sheet and fetch products from CRM."}
        </div>
      )}

      <RateCardView />
      </main>
      {selectedRow && <AwbDetail row={selectedRow} settings={settings} onClose={closeDetail} />}
    </div>
  );
}
