import { RATE_CARD, SERVICES, SLABS, ZONES } from "../lib/rateCard.js";

const STEP_LABEL = { "500g": "500 g", "2kg": "1 kg", "5kg": "1 kg", "10kg": "1 kg" };
const SLAB_LABEL = { "500g": "0–500 g", "2kg": "0–2 kg", "5kg": "0–5 kg", "10kg": "0–10 kg" };

export default function RateCardView() {
  const lines = [];
  for (const slab of SLABS) {
    for (const svc of SERVICES) {
      const s = RATE_CARD[svc][slab];
      lines.push({ label: `${svc} ${SLAB_LABEL[slab]}`, values: s.base });
      lines.push({ label: `${svc} every additional ${STEP_LABEL[slab]}`, values: s.add, sub: true });
    }
  }
  return (
    <details className="list-section ratecard">
      <summary className="toggle">Rate card applied (Delhivery email • cheapest slab applied)</summary>
      <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Slab</th>
            {ZONES.map((z) => (
              <th key={z} className="num">{z}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map((l) => (
            <tr key={l.label} className={l.sub ? "sub" : ""}>
              <td>{l.label}</td>
              {l.values.map((v, i) => (
                <td key={i} className="num">{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </details>
  );
}
