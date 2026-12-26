// Table columns, shared by the tables and all exports.
const money = (v) => (v == null ? "" : Number(v).toFixed(2));
const num = (v) => (v == null ? "" : String(v));

/** Main comparison (single-product shipments). */
export const COLUMNS = [
  { key: "awb", label: "AWB", fmt: num },
  { key: "product", label: "Product (CRM)", fmt: num },
  { key: "status", label: "Status", fmt: num },
  { key: "chargeType", label: "Type", fmt: num },
  { key: "zone", label: "Zone", fmt: num },
  { key: "chargedWeight", label: "Charged wt (g)", fmt: num, numeric: true },
  { key: "declaredWeight", label: "CRM wt (g)", fmt: num, numeric: true },
  { key: "weightDiff", label: "Wt diff (g)", fmt: num, numeric: true },
  { key: "billedFreight", label: "Billed freight", fmt: money, numeric: true },
  { key: "cardCharged", label: "Card @ charged wt", fmt: money, numeric: true },
  { key: "cardDeclared", label: "Card @ CRM wt", fmt: money, numeric: true },
  { key: "slabDeclared", label: "Slab used", fmt: num },
  { key: "diffFreight", label: "Freight diff", fmt: money, numeric: true, diff: true },
  { key: "billedTotal", label: "Billed total", fmt: money, numeric: true },
  { key: "estTotalDeclared", label: "Est. total @ CRM wt", fmt: money, numeric: true },
  { key: "diffTotal", label: "Total diff", fmt: money, numeric: true, diff: true },
];

const BILLING_BASE = [
  { key: "awb", label: "AWB", fmt: num },
  { key: "item", label: "Item shipped", fmt: num },
  { key: "status", label: "Status", fmt: num },
  { key: "zone", label: "Zone", fmt: num },
  { key: "chargedWeight", label: "Charged wt (g)", fmt: num, numeric: true },
  { key: "billedFreight", label: "Billed freight", fmt: money, numeric: true },
  { key: "billedTotal", label: "Billed total", fmt: money, numeric: true },
];

/** Shipments with more than one product / a quantity. */
export const MULTIPLE_COLUMNS = BILLING_BASE;

/** Single-product shipments not found in CRM. */
export const UNMATCHED_COLUMNS = [
  ...BILLING_BASE.slice(0, 2),
  { key: "reason", label: "Reason", fmt: num },
  ...BILLING_BASE.slice(2),
];

export const toTableData = (rows, columns = COLUMNS) => ({
  head: columns.map((c) => c.label),
  body: rows.map((r) => columns.map((c) => c.fmt(r[c.key]))),
});
