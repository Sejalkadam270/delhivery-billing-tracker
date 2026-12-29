import { test } from "node:test";
import assert from "node:assert/strict";
import { buildProductMap, classifyItem, findProduct } from "../src/lib/products.js";

const map = buildProductMap([
  "CVC – Mustangg Motor", "CVC – Mustangg Full Product", "CVC – Stark Motor", "CVC- Stark Motor Only",
  "CVC – Stark Full Product", "Turbo Vacuum Motor V2", "Mighty Vacuum Cleaner", "Shakti Printer",
].map((name) => ({ name, weight: 1 })));
const found = (s) => findProduct(s, map)?.product.name ?? null;

test("auto-match: missing CVC, typos and vacuum cleaner names", () => {
  assert.equal(found("Mustagg motor"), "CVC – Mustangg Motor");
  assert.equal(found("Mustagg car vaccum cleaner"), "CVC – Mustangg Full Product");
  assert.equal(found("Mustangg Car Vacuum Cleaner"), "CVC – Mustangg Full Product");
  assert.equal(found("Stark Vacuum Cleaner"), "CVC – Stark Full Product");
  assert.equal(found("Stark Motor"), "CVC – Stark Motor");
  assert.equal(findProduct("Mustagg motor", map).auto, true);
});

test("auto-match: exact names stay exact", () => {
  assert.deepEqual([found("Mighty Vacuum Cleaner"), findProduct("Mighty Vacuum Cleaner", map).auto], ["Mighty Vacuum Cleaner", false]);
  assert.equal(findProduct("CVC Mustangg Motor", map).auto, false);
});

test("auto-match: unclear names are not guessed", () => {
  for (const s of ["Mustagg Motor car vaccum cleaner", "Stark", "Stark Battery", "Turbo Vacuum Motor V3", "Vacuum Cleaner", "Car Vacuum Cleaner", ""]) {
    assert.equal(found(s), null, s);
  }
});

test("auto-match: quantities are still multiple", () => {
  assert.equal(classifyItem("Mustagg motor x2", map).multiple, true);
  assert.equal(classifyItem("Mustagg motor(2)", map).multiple, true);
  assert.equal(classifyItem("Mustagg motor, Shakti Printer", map).multiple, true);
});
