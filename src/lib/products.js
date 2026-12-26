// Matching billing-sheet item names to CRM products.

/** "CVC – Mustangg Motor" and "CVC Mustangg Motor" -> "cvcmustanggmotor". */
export const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Classify item_shipped against the CRM products. Returns
 *   { multiple: true }                      - more than one product, or a quantity
 *   { multiple: false, product: p | null }  - one product (null = not in CRM)
 *
 * Rules, in order:
 *  1. "," or "~"                    -> multiple   ("Chopper, sealing machine", "A(1)~B(1)")
 *  2. quantity suffix "x2"          -> multiple   (not "4x6 Inch Roll" / "Silver Label 50 x 30")
 *  3. ends in "(1)" and the name without it is a CRM product -> that product ("Shakti Printer(1)")
 *  4. any other bracket number      -> multiple   ("VC Motor New Design(1)", "Shakti Printer(2)")
 *  5. otherwise                     -> one product, matched as-is ("Chopper and Metal Hepa Filter")
 */
export function classifyItem(item, productMap) {
  const s = String(item || "").trim();
  if (/[,~]/.test(s) || /\sx\d+\s*$/i.test(s)) return { multiple: true };

  if (/\(\d+\)/.test(s)) {
    const m = s.match(/^(.*?)\s*\(1\)\s*$/);
    const product = m ? productMap.get(normName(m[1])) : null;
    return product ? { multiple: false, product } : { multiple: true };
  }

  return { multiple: false, product: s ? productMap.get(normName(s)) || null : null };
}

/** CRM products -> Map(normalised name -> product). First one wins on duplicates. */
export function buildProductMap(products) {
  const map = new Map();
  for (const p of products || []) {
    const key = normName(p.name);
    if (key && !map.has(key)) map.set(key, p);
  }
  return map;
}
