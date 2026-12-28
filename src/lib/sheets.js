// Turn raw sheet rows (array of arrays, first row = headers) into typed records.

/** Strip Excel escaping like ="69286910016170" and whitespace. */
export function clean(v) {
  let s = v == null ? "" : String(v).trim();
  const m = s.match(/^="(.*)"$/);
  if (m) s = m[1];
  return s.trim();
}

/** "30,848.40", "₹2,556.62", "11658gm" -> number; blank -> null. */
export function toNum(v) {
  const s = clean(v).replace(/[₹,\s]/g, "").replace(/(gms|gm|g)$/i, "");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** Pickup date -> "2026-11-26" (sorts correctly as text), or "" if unreadable.
 *  Accepts 11/26/2026 (the billing sheet), 2026-11-26, a Date or an Excel serial. */
export function toDate(v) {
  const make = (y, m, d) =>
    m >= 1 && m <= 12 && d >= 1 && d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` : "";
  if (v instanceof Date) return isNaN(v) ? "" : make(v.getFullYear(), v.getMonth() + 1, v.getDate());
  const s = clean(v);
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return make(m[1], Number(m[2]), Number(m[3]));
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2})\b/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    const year = m[3].length === 2 ? "20" + m[3] : m[3];
    return a > 12 ? make(year, b, a) : make(year, a, b); // month first, unless that is impossible
  }
  if (/^\d{5}(\.\d+)?$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(s)) * 86400000);
    return make(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return "";
}

const norm = (h) => clean(h).toLowerCase().replace(/[^a-z0-9]/g, "");

function findCol(headers, candidates) {
  const n = headers.map(norm);
  for (const c of candidates) {
    const i = n.indexOf(c);
    if (i >= 0) return i;
  }
  for (const c of candidates) {
    const i = n.findIndex((h) => h.includes(c));
    if (i >= 0) return i;
  }
  return -1;
}

function mapColumns(rows, spec, required, label) {
  if (!rows.length) throw new Error(`${label}: the file is empty.`);
  const headers = rows[0];
  const idx = {};
  for (const key of Object.keys(spec)) idx[key] = findCol(headers, spec[key]);
  const missing = required.filter((k) => idx[k] < 0);
  if (missing.length) {
    throw new Error(
      `${label}: could not find column(s) ${missing.join(", ")}. ` +
        `Columns in file: ${headers.map(clean).join(" | ")}`
    );
  }
  return idx;
}

const BILLING_COLS = {
  awb: ["waybillnum", "waybillnumber", "waybill", "awbnumber", "awbno", "awb"],
  item: ["itemshipped", "itemsshipped", "productname"],
  status: ["status", "shipmentstatus"],
  zone: ["zone"],
  weight: ["chargedweight", "chargeableweight"],
  dl: ["chargedl"],
  rto: ["chargerto"],
  dto: ["chargedto"],
  total: ["totalamount", "total"],
  pickup: ["pickupdate"],
};

/** Billing sheet (CVC & pickup details): item shipped, charged weight, zone, charges, total. */
export function readBilling(rows) {
  const ix = mapColumns(rows, BILLING_COLS, ["awb", "item", "status", "zone", "weight", "total"], "Billing sheet");
  const get = (r, k) => (ix[k] >= 0 ? r[ix[k]] : "");
  return rows
    .slice(1)
    .map((r) => ({
      awb: clean(get(r, "awb")),
      item: clean(get(r, "item")),
      status: clean(get(r, "status")),
      zone: clean(get(r, "zone")).toUpperCase(),
      chargedWeight: toNum(get(r, "weight")),
      billedFreight: (toNum(get(r, "dl")) || 0) + (toNum(get(r, "rto")) || 0) + (toNum(get(r, "dto")) || 0),
      billedTotal: toNum(get(r, "total")),
      date: toDate(get(r, "pickup")),
    }))
    .filter((b) => b.awb);
}
