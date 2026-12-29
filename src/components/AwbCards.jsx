// Tablet and phone view of the AWB list: one card per shipment instead of a wide table.
import { fmtDate } from "../lib/columns.js";

const rs = (v) => (v == null ? "—" : "₹" + Number(v).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const g = (v) => (v == null || v === "" ? "—" : Number(v).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " g");

export default function AwbCards({ rows, onSelect }) {
  return (
    <ul className="cards">
      {rows.map((r, i) => {
        const compared = r.category === "Matched";
        const Tag = compared ? "button" : "div";
        return (
          <li key={`${r.awb}-${i}`}>
            <Tag className="awb-card" {...(compared && { onClick: () => onSelect(r) })}>
              <span className="card-head">
                <strong>AWB No. {r.awb}</strong>
                {r.status && <span className={`pill pill-${r.status.toLowerCase().replace(/[^a-z]/g, "")}`}>{r.status}</span>}
              </span>
              <span className="card-line">Product: {r.product || "—"}</span>
              {r.autoMatched && (
                <span className="card-line">
                  <span className="auto-tag">Auto-matched</span> from "{r.item}"
                </span>
              )}
              <span className="card-line">Pickup: {fmtDate(r.date) || "—"}</span>
              {compared ? (
                <>
                  <span className="card-line tablet-only">
                    <span>Charged: {g(r.chargedWeight)}</span>
                    <span>CRM: {g(r.declaredWeight)}</span>
                    <span>Diff: {g(r.weightDiff)}</span>
                  </span>
                  <span className="card-line phone-only">Wt Diff: {g(r.weightDiff)}</span>
                  <span className="card-line">
                    <span className="tablet-only">Billed: {rs(r.billedFreight)}</span>
                    <span className="tablet-only">Card: {rs(r.cardDeclared)}</span>
                    <span className={r.diffFreight > 0 ? "red" : ""}>Freight Diff: {rs(r.diffFreight)}</span>
                    <strong className="card-total">Total: {rs(r.billedTotal)}</strong>
                  </span>
                  <span className={`card-line ${r.diffTotal > 0 ? "red" : ""}`}>Total Diff: {rs(r.diffTotal)}</span>
                </>
              ) : (
                <>
                  <span className="card-line">
                    <span>Charged: {g(r.chargedWeight)}</span>
                    <span>Zone: {r.zone || "—"}</span>
                  </span>
                  <span className="card-line">
                    <span>Billed: {rs(r.billedFreight)}</span>
                    <strong className="card-total">Total: {rs(r.billedTotal)}</strong>
                  </span>
                  <span className="card-line muted">{r.reason || r.category} · not compared</span>
                </>
              )}
              {compared && <span className="chev" aria-hidden="true">›</span>}
            </Tag>
          </li>
        );
      })}
    </ul>
  );
}
