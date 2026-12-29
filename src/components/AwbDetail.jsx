import { useEffect } from "react";
import { explainSlabs, round2, servicesFor, totalBreakdown } from "../lib/calc.js";

const SLAB_LABEL = { "500g": "0–500 g", "2kg": "0–2 kg", "5kg": "0–5 kg", "10kg": "0–10 kg" };
const LIMIT_LABEL = { "500g": "500 g", "2kg": "2 kg", "5kg": "5 kg", "10kg": "10 kg" };
const rs = (n) => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rs0 = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const g = (n) => Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 }) + " g";

function PartText({ p, slab, multi }) {
  const label = multi ? `${p.service}: ` : "";
  if (p.steps === 0) return <div>{label}{rs0(p.base)} · none (under {LIMIT_LABEL[slab]})</div>;
  const unit = p.step === 500 ? "500 g" : "kg";
  return (
    <div>
      {label}
      {rs0(p.base)} + {p.steps} × {rs0(p.add)} <span className="muted">({g(p.extra)} over → {p.steps} × {unit})</span>
    </div>
  );
}

function SlabTable({ title, weight, slabs }) {
  const multi = slabs[0].parts.length > 1;
  return (
    <div className="step">
      <h3>{title}</h3>
      <table className="mini">
        <thead>
          <tr>
            <th>Slab</th>
            <th>Calculation</th>
            <th className="num">Price</th>
          </tr>
        </thead>
        <tbody>
          {slabs.map((s) => (
            <tr key={s.slab} className={s.cheapest ? "best" : ""}>
              <td>{SLAB_LABEL[s.slab]}</td>
              <td>
                {s.parts.map((p) => (
                  <PartText key={p.service} p={p} slab={s.slab} multi={multi} />
                ))}
              </td>
              <td className="num">
                {rs0(s.amount)} {s.cheapest && "✅"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="step-note">
        Cheapest at {g(weight)}: <strong>{rs0(slabs.find((s) => s.cheapest).amount)}</strong> ({SLAB_LABEL[slabs.find((s) => s.cheapest).slab]} slab)
      </p>
    </div>
  );
}

export default function AwbDetail({ row, settings, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const services = servicesFor(row.status);
  const atCrm = explainSlabs(services, row.zone, row.declaredWeight);
  const atCharged = row.chargedWeight == null ? null : explainSlabs(services, row.zone, row.chargedWeight);
  const t = totalBreakdown(row.cardDeclared, settings);
  const hasTotal = row.billedTotal != null;
  const over = hasTotal ? row.diffTotal : row.diffFreight;

  const extraWeight = row.cardCharged == null ? null : round2(row.cardCharged - row.cardDeclared);
  const aboveCard = row.cardCharged == null ? null : round2(row.billedFreight - row.cardCharged);

  return (
    <div className="drawer-root">
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={`Calculation for AWB ${row.awb}`}>
        <div className="drawer-head">
          <div>
            <div className="drawer-kicker">How it is calculated</div>
            <h2>AWB {row.awb}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>

        <div className="drawer-body">
          <div className="facts">
            <div>
              <span>Product</span>
              <strong>{row.product}</strong>
              {row.autoMatched && <span>Auto-matched from "{row.item}" in the billing sheet. Check it before claiming.</span>}
            </div>
            <div><span>Status · Type · Zone</span><strong>{row.status} · {row.chargeType} · {row.zone}</strong></div>
            <div><span>Actual weight (CRM)</span><strong>{g(row.declaredWeight)}</strong></div>
            <div><span>Charged weight</span><strong>{row.chargedWeight == null ? "—" : g(row.chargedWeight)}</strong></div>
            <div><span>Extra weight charged</span><strong className={row.weightDiff > 0 ? "red" : ""}>{row.weightDiff == null ? "—" : g(row.weightDiff)}</strong></div>
          </div>

          <div className={`verdict ${over > 0 ? "bad" : "good"}`}>
            {over > 0 ? (
              <>
                At the actual weight, Delhivery should have charged <strong>{rs(hasTotal ? t.total : row.cardDeclared)}</strong>. They billed{" "}
                <strong>{rs(hasTotal ? row.billedTotal : row.billedFreight)}</strong>, so you were <strong>overcharged by {rs(over)}</strong>.
              </>
            ) : (
              <>No overcharge: the bill is at or below the rate-card price for the actual weight.</>
            )}
          </div>

          {atCrm && <SlabTable title={`Step 1: Cheapest slab at the actual weight (${services.join(" + ")}, zone ${row.zone})`} weight={row.declaredWeight} slabs={atCrm} />}
          {services.length > 1 && <p className="step-note">{row.status} is charged as {services.join(" + ")}; both parts use the same slab.</p>}

          {atCharged && <SlabTable title="Step 2: Same calculation at the charged weight" weight={row.chargedWeight} slabs={atCharged} />}

          <div className="step">
            <h3>Step 3: Estimated total at the actual weight</h3>
            <table className="mini">
              <tbody>
                <tr><td>Freight</td><td className="num">{rs(t.freight)}</td></tr>
                <tr><td>+ DPH {t.dphPct}%</td><td className="num">{rs(t.dph)}</td></tr>
                <tr><td>+ Peak charge</td><td className="num">{rs(t.peak)}</td></tr>
                <tr><td>Subtotal</td><td className="num">{rs(t.subtotal)}</td></tr>
                <tr><td>+ GST {t.gstPct}%</td><td className="num">{rs(t.gst)}</td></tr>
                <tr className="best"><td>Estimated total</td><td className="num">{rs(t.total)}</td></tr>
              </tbody>
            </table>
          </div>

          <div className="step">
            <h3>Step 4: Compare with the bill</h3>
            <table className="mini">
              <thead>
                <tr><th></th><th className="num">Weight</th><th className="num">Freight</th><th className="num">Total</th></tr>
              </thead>
              <tbody>
                <tr>
                  <td>Delhivery billed</td>
                  <td className="num">{row.chargedWeight == null ? "—" : g(row.chargedWeight)}</td>
                  <td className="num">{rs(row.billedFreight)}</td>
                  <td className="num">{hasTotal ? rs(row.billedTotal) : "—"}</td>
                </tr>
                <tr>
                  <td>Rate card (actual weight)</td>
                  <td className="num">{g(row.declaredWeight)}</td>
                  <td className="num">{rs(row.cardDeclared)}</td>
                  <td className="num">{rs(t.total)}</td>
                </tr>
                <tr className="diff">
                  <td>Difference</td>
                  <td className="num">{row.weightDiff == null ? "—" : (row.weightDiff > 0 ? "+" : "") + g(row.weightDiff)}</td>
                  <td className="num">{rs(row.diffFreight)}</td>
                  <td className="num">{hasTotal ? rs(row.diffTotal) : "—"}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {extraWeight != null && row.diffFreight !== 0 && (
            <div className="step">
              <h3>Why the freight differs</h3>
              <table className="mini">
                <tbody>
                  <tr>
                    <td>Extra weight charged <span className="muted">(card @ charged − card @ actual: {rs0(row.cardCharged)} − {rs0(row.cardDeclared)})</span></td>
                    <td className="num">{rs(extraWeight)}</td>
                  </tr>
                  <tr>
                    <td>{aboveCard >= 0 ? "Billed above the card" : "Billed below the card"} <span className="muted">(billed − card @ charged: {rs0(row.billedFreight)} − {rs0(row.cardCharged)})</span></td>
                    <td className="num">{rs(aboveCard)}</td>
                  </tr>
                  <tr className="best">
                    <td>Freight difference</td>
                    <td className="num">{rs(row.diffFreight)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
