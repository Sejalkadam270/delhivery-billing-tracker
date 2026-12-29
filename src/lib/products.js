// Matching billing-sheet item names to CRM products.

/** "CVC – Mustangg Motor" and "CVC Mustangg Motor" -> "cvcmustanggmotor". */
export const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** "CVC – Mustangg Motor" -> ["mustangg", "motor"]. The CVC prefix is ignored. */
const wordsOf = (s) =>
  String(s || "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w && w !== "cvc");

/** Number of single-letter edits between two words. */
function editDistance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    row = next;
  }
  return row[b.length];
}

const sameWord = (a, b) => a === b;
/** Allows one wrong, missing or extra letter in words of 5+ letters. Anything with a digit (V2, 4x6) must be exact. */
const similarWord = (a, b) =>
  a === b || (!/\d/.test(a + b) && Math.min(a.length, b.length) >= 5 && editDistance(a, b) <= 1);

const sameWords = (a, b, same) => a.length === b.length && a.every((w, i) => same(w, b[i]));

/**
 * Find the CRM product for a name: { product, auto } or null. auto = the name was not exactly the CRM name.
 *  1. exact name
 *  2. same words without "CVC"            "Mustangg Motor"            -> CVC – Mustangg Motor
 *  3. the same, with one-letter typos     "Mustagg motor"             -> CVC – Mustangg Motor
 *  4. "<brand> (car) vacuum cleaner"      "Mustagg car vaccum cleaner" -> CVC – Mustangg Full Product
 * If several products fit, nothing is matched: a wrong product would mean a wrong claim.
 */
export function findProduct(name, productMap) {
  const exact = productMap.get(normName(name));
  if (exact) return { product: exact, auto: false };

  const words = wordsOf(name);
  if (!words.length) return null;

  const targets = [words];
  const [vacuum, cleaner] = words.slice(-2);
  if (words.length > 2 && similarWord(vacuum, "vacuum") && similarWord(cleaner, "cleaner")) {
    const brand = words.slice(0, -2).filter((w) => w !== "car");
    if (brand.length) targets.push([...brand, "full", "product"]);
  }

  for (const target of targets) {
    for (const same of [sameWord, similarWord]) {
      const found = [...productMap.values()].filter((p) => sameWords(target, wordsOf(p.name), same));
      if (found.length === 1) return { product: found[0], auto: true };
      if (found.length > 1) return null;
    }
  }
  return null;
}

/**
 * Classify item_shipped against the CRM products. Returns
 *   { multiple: true }                      - more than one product, or a quantity
 *   { multiple: false, product: p | null, auto }  - one product (null = not in CRM; auto = see findProduct)
 *
 * Rules, in order:
 *  1. "," or "~"                    -> multiple   ("Chopper, sealing machine", "A(1)~B(1)")
 *  2. quantity suffix "x2"          -> multiple   (not "4x6 Inch Roll" / "Silver Label 50 x 30")
 *  3. ends in "(1)" and the name without it matches a CRM product -> that product ("Shakti Printer(1)")
 *  4. any other bracket number      -> multiple   ("VC Motor New Design(1)", "Shakti Printer(2)")
 *  5. otherwise                     -> one product, matched whole ("Chopper and Metal Hepa Filter")
 */
export function classifyItem(item, productMap) {
  const s = String(item || "").trim();
  if (/[,~]/.test(s) || /\sx\d+\s*$/i.test(s)) return { multiple: true };

  if (/\(\d+\)/.test(s)) {
    const m = s.match(/^(.*?)\s*\(1\)\s*$/);
    const found = m && findProduct(m[1], productMap);
    return found ? { multiple: false, ...found } : { multiple: true };
  }

  return { multiple: false, product: null, ...findProduct(s, productMap) };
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
