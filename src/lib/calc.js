import { RATE_CARD, SLABS, ZONES } from "./rateCard.js";
import { classifyItem } from "./products.js";

// multipleLimit: multiple-product shipments with billed total above this go to their own section.
export const DEFAULT_SETTINGS = { dphPct: 2.25, peak: 2, gstPct: 18, multipleLimit: 300 };

export const round2 = (n) => Math.round(n * 100) / 100;

/** Price for one slab: base + every started step above the slab limit. */
export function slabPrice(slab, zoneIndex, weight) {
  const extra = Math.max(0, weight - slab.slab);
  const steps = Math.ceil(extra / slab.step - 1e-9); // tolerate float noise
  return slab.base[zoneIndex] + steps * slab.add[zoneIndex];
}

/** Delivered -> DL, RTO -> DL + RTO, DTO -> DTO. */
export function servicesFor(status) {
  const s = String(status || "").toUpperCase();
  if (s.includes("RTO")) return ["DL", "RTO"];
  if (s.includes("DTO")) return ["DTO"];
  return ["DL"];
}

/**
 * Rate-card freight using the cheapest slab.
 * For RTO (DL + RTO) both parts use the same slab.
 * Returns { amount, slab } or null if the zone/weight is unusable.
 */
export function cardFreight(services, zone, weight) {
  const zi = ZONES.indexOf(String(zone || "").trim().toUpperCase());
  if (zi < 0 || weight == null || !(weight >= 0)) return null;
  let best = null;
  for (const slabName of SLABS) {
    let amount = 0;
    for (const svc of services) amount += slabPrice(RATE_CARD[svc][slabName], zi, weight);
    if (!best || amount < best.amount) best = { amount, slab: slabName };
  }
  return best;
}

/** Freight -> estimated invoice total, the way the billing sheet builds it:
 *  (freight + DPH% of freight + peak charge) + GST. */
export function estimateTotal(freight, settings = DEFAULT_SETTINGS) {
  const { dphPct, peak, gstPct } = { ...DEFAULT_SETTINGS, ...settings };
  return round2((freight * (1 + dphPct / 100) + peak) * (1 + gstPct / 100));
}

/**
 * Step-by-step version of cardFreight, for showing the working.
 * Returns [{ slab, amount, cheapest, parts: [{ service, base, extra, steps, add, price }] }]
 * or null if the zone/weight is unusable. Same maths as cardFreight.
 */
export function explainSlabs(services, zone, weight) {
  const zi = ZONES.indexOf(String(zone || "").trim().toUpperCase());
  if (zi < 0 || weight == null || !(weight >= 0)) return null;
  const list = SLABS.map((slabName) => {
    const parts = services.map((service) => {
      const s = RATE_CARD[service][slabName];
      const extra = Math.max(0, weight - s.slab);
      const steps = Math.ceil(extra / s.step - 1e-9);
      return { service, base: s.base[zi], extra: round2(extra), steps, add: s.add[zi], step: s.step, price: slabPrice(s, zi, weight) };
    });
    return { slab: slabName, amount: parts.reduce((sum, p) => sum + p.price, 0), parts, cheapest: false };
  });
  const best = list.reduce((a, b) => (b.amount < a.amount ? b : a));
  best.cheapest = true;
  return list;
}

/** Freight -> each line of the estimated total. `total` equals estimateTotal(freight, settings). */
export function totalBreakdown(freight, settings = DEFAULT_SETTINGS) {
  const { dphPct, peak, gstPct } = { ...DEFAULT_SETTINGS, ...settings };
  const dph = (freight * dphPct) / 100;
  const subtotal = freight + dph + peak;
  const gst = (subtotal * gstPct) / 100;
  return { freight, dphPct, dph: round2(dph), peak, subtotal: round2(subtotal), gstPct, gst: round2(gst), total: estimateTotal(freight, settings) };
}

/**
 * Match billing rows to CRM products and compare.
 * billing:    [{ awb, item, status, zone, chargedWeight, billedFreight, billedTotal }]
 * productMap: Map(normalised name -> { name, weight }) from buildProductMap
 * Declared weight = the CRM product's Weight (grams).
 *
 * Returns { rows, multipleHigh, multipleLow, unmatched, stats }:
 *  rows         - single-product shipments that were compared
 *  multipleHigh - more than one product / a quantity, billed total above settings.multipleLimit
 *  multipleLow  - the same, billed total at or below the limit (or blank)
 *  unmatched    - single-product shipments whose name is not in CRM, or has no weight there
 */
export function compareShipments(billing, productMap, settings = DEFAULT_SETTINGS) {
  const { multipleLimit } = { ...DEFAULT_SETTINGS, ...settings };
  const rows = [];
  const multipleHigh = [];
  const multipleLow = [];
  const unmatched = [];
  let badZone = 0;

  for (const b of billing) {
    const cls = classifyItem(b.item, productMap);
    if (cls.multiple) {
      (b.billedTotal != null && b.billedTotal > multipleLimit ? multipleHigh : multipleLow).push(b);
      continue;
    }
    const product = cls.product;
    if (!product || !(product.weight > 0)) {
      unmatched.push({
        ...b,
        reason: !b.item ? "No item name" : product ? "No weight in CRM" : "Not in CRM",
      });
      continue;
    }
    const declared = product.weight;
    const services = servicesFor(b.status);
    const atDeclared = cardFreight(services, b.zone, declared);
    if (!atDeclared) {
      badZone++;
      continue;
    }
    const atCharged = cardFreight(services, b.zone, b.chargedWeight);
    const estTotalDeclared = estimateTotal(atDeclared.amount, settings);
    const diffFreight = round2(b.billedFreight - atDeclared.amount);
    const diffTotal = b.billedTotal == null ? null : round2(b.billedTotal - estTotalDeclared);

    rows.push({
      awb: b.awb,
      product: product.name,
      item: b.item, // name in the billing sheet
      autoMatched: Boolean(cls.auto),
      status: b.status,
      chargeType: services.join(" + "),
      zone: b.zone,
      chargedWeight: b.chargedWeight,
      declaredWeight: declared,
      length: product.length ?? null, // cm, for the claim sheet
      width: product.width ?? null,
      height: product.height ?? null,
      date: b.date,
      weightDiff: b.chargedWeight == null ? null : round2(b.chargedWeight - declared),
      billedFreight: b.billedFreight,
      cardCharged: atCharged ? atCharged.amount : null,
      slabCharged: atCharged ? atCharged.slab : "",
      cardDeclared: atDeclared.amount,
      slabDeclared: atDeclared.slab,
      diffFreight,
      billedTotal: b.billedTotal,
      estTotalDeclared,
      diffTotal,
      // Shown only when the billed amount is higher than the declared-weight amount
      overcharged: diffFreight > 0 || (diffTotal != null && diffTotal > 0),
    });
  }

  const over = rows.filter((r) => r.overcharged);
  const stats = {
    billingRows: billing.length,
    matched: rows.length,
    multipleHigh: multipleHigh.length,
    multipleLow: multipleLow.length,
    multipleLimit,
    unmatched: unmatched.length,
    badZone,
    overcharged: over.length,
    extraFreight: round2(over.reduce((s, r) => s + Math.max(0, r.diffFreight), 0)),
    extraTotal: round2(over.reduce((s, r) => s + Math.max(0, r.diffTotal || 0), 0)),
  };
  return { rows, multipleHigh, multipleLow, unmatched, stats };
}
