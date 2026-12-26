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
    }))
    .filter((b) => b.awb);
}
