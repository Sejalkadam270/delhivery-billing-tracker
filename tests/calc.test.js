import { test } from "node:test";
import assert from "node:assert/strict";
import { cardFreight, estimateTotal, servicesFor, compareShipments, explainSlabs, totalBreakdown } from "../src/lib/calc.js";
import { clean, toNum, toDate, readBilling } from "../src/lib/sheets.js";
import { normName, classifyItem, buildProductMap } from "../src/lib/products.js";

test("charge type by status", () => {
  assert.deepEqual(servicesFor("Delivered"), ["DL"]);
  assert.deepEqual(servicesFor("RTO"), ["DL", "RTO"]);
  assert.deepEqual(servicesFor("DTO"), ["DTO"]);
});

test("DTO 11658 g D2 = 672 (cheapest = 10 kg slab)", () => {
  assert.deepEqual(cardFreight(["DTO"], "D2", 11658), { amount: 672, slab: "10kg" });
});

test("DL 11658 g D2 = 394", () => {
  assert.equal(cardFreight(["DL"], "D2", 11658).amount, 394);
});

test("DTO 30848.4 g D2 = 564 + 21x54 = 1698", () => {
  assert.equal(cardFreight(["DTO"], "D2", 30848.4).amount, 1698);
});

test("small weights and exact slab edges", () => {
  assert.equal(cardFreight(["DL"], "A", 120).amount, 26);
  assert.equal(cardFreight(["DL"], "A", 500).amount, 26);
  assert.equal(cardFreight(["DL"], "A", 501).amount, 50); // 26 + 24
  assert.equal(cardFreight(["DL"], "D2", 2000).amount, 105);
});

test("RTO = DL + RTO on the same slab", () => {
  // 660 g D2: 500g slab DL 43+40 = 83, RTO 40+40 = 80 -> 163
  assert.deepEqual(cardFreight(["DL", "RTO"], "D2", 660), { amount: 163, slab: "500g" });
});

test("unknown zone -> null", () => {
  assert.equal(cardFreight(["DL"], "Z", 100), null);
});

test("estimated total matches billing sheet formula", () => {
  // billing row: DL 27 -> total 34.94
  assert.equal(estimateTotal(27), 34.94);
  // DTO 203 -> total 247.29
  assert.equal(estimateTotal(203), 247.29);
});

test("Excel escaping and number parsing", () => {
  assert.equal(clean('="69286910016170"'), "69286910016170");
  assert.equal(toNum("30,848.40"), 30848.4);
  assert.equal(toNum("11658gm"), 11658);
  assert.equal(toNum(""), null);
});

test("product names match ignoring case, spaces and punctuation", () => {
  assert.equal(normName("CVC – Mustangg Motor"), normName("CVC Mustangg Motor"));
  assert.equal(normName("Shakti Printer"), normName("shakti  printer"));
});

const BILLING_HEAD = ["waybill_num", "item_shipped", "status", "charged_weight", "zone", "charge_DL", "charge_RTO", "charge_DTO", "total amount"];
const PRODUCTS = buildProductMap([
  { name: "All In One Vacuum Cleaner", length: 30, width: 29, height: 67, weight: 11658 },
  { name: "Shakti Printer", length: 34, width: 24, height: 24, weight: 2415 },
  { name: "CVC – Mustangg Motor", length: 25, width: 11, height: 11, weight: 600 },
  { name: "No Weight Product", length: 1, width: 1, height: 1, weight: null },
  { name: "Chopper and Metal Hepa Filter", length: 13, width: 15, height: 13, weight: 400 },
  { name: "4x6 Inch Roll PK1", length: 11, width: 12, height: 11, weight: 823 },
  { name: "Silver Label 50 x 30", length: 3, width: 7, height: 9, weight: 18 },
]);

test("single / multiple classification", () => {
  const single = (s) => classifyItem(s, PRODUCTS);
  // one product, found in CRM
  for (const [item, name] of [
    ["Shakti Printer", "Shakti Printer"],
    ["Shakti Printer(1)", "Shakti Printer"],
    ["shakti printer (1)", "Shakti Printer"],
    ["Chopper and Metal Hepa Filter", "Chopper and Metal Hepa Filter"],
    ["4x6 Inch Roll PK1", "4x6 Inch Roll PK1"],
    ["Silver Label 50 x 30", "Silver Label 50 x 30"],
  ]) {
    const c = single(item);
    assert.equal(c.multiple, false, item);
    assert.equal(c.product?.name, name, item);
  }
  // one product, not in CRM
  assert.deepEqual(single("Mustangg Car Vacuum Cleaner"), { multiple: false, product: null });
  // multiple section
  for (const s of [
    "Chopper, sealing machine",
    "Mopping Solution x2",
    "DT 50x30 PK1 x5",
    "Shakti Printer(2)",
    "VC Motor New Design(1)",
    "50x30mm DT 25 rolls(1)",
    "A4 printer( A80 Black 304 DPI) and 200 A4 sheets(1)",
    "10 (50x15mm) waterproof label and 1 4X6 label rolls.(1)",
    "50x50 colored label rolls - 4, 50x30 colored label rolls - 3(1)",
    "NEW STARK VACUMM CLEANER(1)~7500mAh stark battery(1)",
  ]) {
    assert.equal(single(s).multiple, true, s);
  }
});

test("example AWB 69286910022245 end to end (CRM weight 11658 g)", () => {
  const billing = readBilling([
    BILLING_HEAD,
    ['="69286910022245"', "All In One Vacuum Cleaner", "DTO", "30848.40", "D2", "0", "0", "2117", "2556.62"],
  ]);
  const { rows, stats } = compareShipments(billing, PRODUCTS);
  const r = rows[0];
  assert.equal(r.product, "All In One Vacuum Cleaner");
  assert.equal(r.declaredWeight, 11658);
  assert.equal(r.cardDeclared, 672);
  assert.equal(r.diffFreight, 2117 - 672);
  assert.equal(r.estTotalDeclared, 813.16);
  assert.equal(r.diffTotal, 1743.46);
  assert.equal(r.overcharged, true);
  assert.equal(stats.overcharged, 1);
});

test("uses CRM Weight only (not L×B×H)", () => {
  const billing = readBilling([BILLING_HEAD, ["1", "Shakti Printer", "Delivered", "3916.8", "A", "60", "0", "0", "80"]]);
  assert.equal(compareShipments(billing, PRODUCTS).rows[0].declaredWeight, 2415);
});

test("rows are split into compared / multiple / not in CRM", () => {
  const billing = readBilling([
    BILLING_HEAD,
    ["1", "CVC Mustangg Motor", "Delivered", "1000", "A", "50", "0", "0", "60"],
    ["2", "Chopper, sealing machine", "Delivered", "500", "A", "26", "0", "0", "35"],
    ["3", "VC Motor New Design(1)", "Delivered", "4000", "A", "100", "0", "0", "120"],
    ["4", "Mustangg Car Vacuum Cleaner", "Delivered", "1000", "A", "50", "0", "0", "60"],
    ["5", "No Weight Product", "Delivered", "1000", "A", "50", "0", "0", "60"],
    ["6", "Shakti Printer(1)", "Delivered", "4000", "A", "100", "0", "0", "120"],
  ]);
  const { rows, multipleHigh, multipleLow, unmatched, stats } = compareShipments(billing, PRODUCTS);
  assert.deepEqual(rows.map((r) => [r.awb, r.product]), [["1", "CVC – Mustangg Motor"], ["6", "Shakti Printer"]]);
  assert.deepEqual([...multipleHigh, ...multipleLow].map((r) => r.awb).sort(), ["2", "3"]);
  assert.deepEqual(unmatched.map((r) => [r.awb, r.reason]), [["4", "Not in CRM"], ["5", "No weight in CRM"]]);
  assert.equal(stats.multipleHigh + stats.multipleLow, 2);
  assert.equal(stats.unmatched, 2);
});

test("multiple section split at billed total ₹300 (editable)", () => {
  const billing = readBilling([
    BILLING_HEAD,
    ["1", "Chopper, sealing machine", "Delivered", "500", "A", "250", "0", "0", "300.01"],
    ["2", "Chopper, sealing machine", "Delivered", "500", "A", "240", "0", "0", "300"],
    ["3", "Mopping Solution x2", "Delivered", "500", "A", "26", "0", "0", "35"],
    ["4", "Mopping Solution x2", "Delivered", "500", "A", "26", "0", "0", ""],
  ]);
  let r = compareShipments(billing, PRODUCTS);
  assert.deepEqual(r.multipleHigh.map((x) => x.awb), ["1"]);
  assert.deepEqual(r.multipleLow.map((x) => x.awb), ["2", "3", "4"]); // exactly 300 and blank total go below
  assert.equal(r.stats.multipleLimit, 300);

  r = compareShipments(billing, PRODUCTS, { multipleLimit: 30 });
  assert.deepEqual(r.multipleHigh.map((x) => x.awb), ["1", "2", "3"]);
});

test("explainSlabs: working for AWB 69286910027171 (DTO C1) matches cardFreight", () => {
  const atCrm = explainSlabs(["DTO"], "C1", 11658);
  assert.deepEqual(atCrm.map((s) => s.amount), [1280, 747, 592, 534]);
  const best = atCrm.find((s) => s.cheapest);
  assert.equal(best.slab, "10kg");
  assert.deepEqual(best.parts[0], { service: "DTO", base: 450, extra: 1658, steps: 2, add: 42, step: 1000, price: 534 });
  assert.equal(best.amount, cardFreight(["DTO"], "C1", 11658).amount);

  const atCharged = explainSlabs(["DTO"], "C1", 17084.6);
  assert.equal(atCharged.find((s) => s.cheapest).amount, 786);
  assert.equal(explainSlabs(["DTO"], "ZZ", 1000), null);
});

test("explainSlabs: RTO shows DL and RTO parts on the same slab", () => {
  const slabs = explainSlabs(["DL", "RTO"], "C1", 1214);
  for (const s of slabs) assert.equal(s.parts.reduce((t, p) => t + p.price, 0), s.amount);
  assert.equal(slabs.find((s) => s.cheapest).amount, cardFreight(["DL", "RTO"], "C1", 1214).amount);
});

test("totalBreakdown: lines add up to estimateTotal", () => {
  const t = totalBreakdown(534);
  assert.equal(t.dph, 12.02);
  assert.equal(t.subtotal, 548.02);
  assert.equal(t.gst, 98.64);
  assert.equal(t.total, 646.66);
  assert.equal(t.total, estimateTotal(534));
});

test("toDate: pickup dates", () => {
  assert.equal(toDate("11/26/2026"), "2026-11-26");
  assert.equal(toDate("12/1/26"), "2026-12-01");
  assert.equal(toDate("26/11/2026"), "2026-11-26");
  assert.equal(toDate("2026-11-26 10:00"), "2026-11-26");
  assert.equal(toDate("46352"), "2026-11-26");
  assert.equal(toDate(""), "");
});
