import { test } from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { buildClaimsCSV, buildClaimsPDF, buildClaimsWorkbook } from "../src/lib/claims.js";

const claim = { awb: "69286910022245", product: "All In One Vacuum Cleaner", declaredWeight: 11658, length: 30, width: 29, height: 67, date: "2026-11-26" };
const missing = { awb: "69286910026762", item: "Mustangg Car Vacuum Cleaner", date: "2026-11-26" };

test("claims workbook follows the claim format and has a Not in CRM tab", async () => {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(await (await buildClaimsWorkbook([claim], [missing])).xlsx.writeBuffer());
  assert.deepEqual(wb.worksheets.map((w) => w.name), ["Weight mismatch claims", "Not in CRM"]);

  const [ws, crm] = wb.worksheets;
  assert.equal(ws.getCell("D1").value, "Box or Flyer Dimensions (Volumetric)");
  assert.equal(ws.getCell("F1").master.address, "D1");
  assert.deepEqual(ws.getRow(2).values.slice(1), [
    "S.No.", "Waybill_num", "CL_Dead / Actual weight of the product", "CL_Length (in Cm)", "CL_Breadth (in Cm)",
    "CL_Height (in Cm)", "Product description", "Quantity", "Month",
  ]);
  assert.deepEqual(ws.getRow(3).values.slice(1), [1, 69286910022245, "11,658 g", 30, 29, 67, "All In One Vacuum Cleaner", 1, "Nov-26"]);
  assert.equal(crm.getCell("B3").value, 69286910026762);
  assert.equal(crm.getCell("G3").value, "Mustangg Car Vacuum Cleaner");
  assert.ok(!crm.getCell("C3").value);
});

test("claims part can be left out", async () => {
  const wb = await buildClaimsWorkbook(null, [missing]);
  assert.deepEqual(wb.worksheets.map((w) => w.name), ["Not in CRM"]);
});

test("claims CSV: both lists in one file", () => {
  const lines = buildClaimsCSV([claim], [missing]).split("\r\n");
  assert.equal(lines[0], "Weight mismatch claims (1)");
  assert.equal(lines[3], '1,69286910022245,"11,658 g",30,29,67,All In One Vacuum Cleaner,1,Nov-26');
  assert.equal(lines[5], "Not in CRM (1)");
  assert.equal(lines[8], "1,69286910026762,,,,,Mustangg Car Vacuum Cleaner,1,Nov-26");
});

test("claims PDF: Not in CRM starts on its own page", () => {
  assert.equal(buildClaimsPDF([claim], [missing]).getNumberOfPages(), 2);
  assert.equal(buildClaimsPDF(null, [missing]).getNumberOfPages(), 1);
});
