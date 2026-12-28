// CSV, Excel, PDF and Word downloads in Delhivery's weight-mismatch claim format
// (the layout of Weightmissmatch_claims.xlsx).
// Two parts: the claims, and the shipments whose product is not in CRM.
// exceljs is used here because the xlsx library cannot write colours or borders.
import {
  AlignmentType, Document, HeadingLevel, Packer, PageOrientation, Paragraph, ShadingType,
  Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType,
} from "docx";
import saveAs from "file-saver";
import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import Papa from "papaparse";

const GROUP_TITLE = "Box or Flyer Dimensions (Volumetric)"; // merged above length / breadth / height
const YELLOW = "FFFF00", CREAM = "FFF2CC", BLUE = "D9E1F2";

const HEAD = [
  { key: "sno", label: "S.No.", width: 18, fill: YELLOW },
  { key: "awb", label: "Waybill_num", width: 21, fill: YELLOW },
  { key: "weight", label: "CL_Dead / Actual weight of the product", width: 23, fill: YELLOW },
  { key: "length", label: "CL_Length (in Cm)", width: 14, fill: CREAM },
  { key: "breadth", label: "CL_Breadth (in Cm)", width: 15, fill: CREAM },
  { key: "height", label: "CL_Height (in Cm)", width: 12, fill: CREAM },
  { key: "product", label: "Product description", width: 28, fill: YELLOW },
  { key: "quantity", label: "Quantity", width: 11, fill: YELLOW },
  { key: "month", label: "Month", width: 11, fill: YELLOW },
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "2026-11-26" -> "Nov-26" */
export const monthLabel = (m) => (m ? `${MONTHS[Number(m.slice(5, 7)) - 1]}-${m.slice(2, 4)}` : "");

/** Table rows -> claim-format rows. Shipments not in CRM have no weight or dimensions. */
export const toClaimRows = (rows) =>
  rows.map((r, i) => ({
    sno: i + 1,
    awb: r.awb,
    weight: r.declaredWeight == null ? "" : `${r.declaredWeight.toLocaleString("en-US")} g`,
    length: r.length ?? "",
    breadth: r.width ?? "",
    height: r.height ?? "",
    product: r.product || r.item || "",
    quantity: 1, // only single-product shipments get here
    month: monthLabel(r.date),
  }));

/** claims = null leaves the claims part out (when only the not-in-CRM list is wanted). */
const sections = (claims, notInCrm) => [
  ...(claims ? [{ title: "Weight mismatch claims", rows: toClaimRows(claims) }] : []),
  { title: "Not in CRM", rows: toClaimRows(notInCrm) },
];

const fileName = (ext) => `Weightmissmatch_claims-${new Date().toISOString().slice(0, 10)}.${ext}`;

export async function buildClaimsWorkbook(claims, notInCrm) {
  const { default: ExcelJS } = await import("exceljs");
  const wb = new ExcelJS.Workbook();
  const side = { style: "medium", color: { argb: "FF000000" } };
  const border = { top: side, left: side, bottom: side, right: side };
  const alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  const solid = (rgb) => ({ type: "pattern", pattern: "solid", fgColor: { argb: "FF" + rgb } });

  for (const { title, rows } of sections(claims, notInCrm)) {
    const ws = wb.addWorksheet(title, { views: [{ state: "frozen", ySplit: 2 }] });
    ws.columns = HEAD.map((h) => ({ key: h.key, width: h.width }));

    ws.getCell("D1").value = GROUP_TITLE;
    ws.getRow(2).values = HEAD.map((h) => h.label);
    HEAD.forEach((h, i) => {
      const inGroup = h.fill === CREAM;
      Object.assign(ws.getCell(1, i + 1), { border, alignment, font: { name: "Calibri", size: 10, bold: true }, ...(inGroup && { fill: solid(BLUE) }) });
      Object.assign(ws.getCell(2, i + 1), { border, alignment, font: { name: "Calibri", size: 10, bold: true }, fill: solid(h.fill) });
    });
    ws.mergeCells("D1:F1");
    ws.getRow(1).height = 25.5;
    ws.getRow(2).height = 26.25;

    for (const r of rows) {
      const row = ws.addRow({
        ...r,
        awb: /^\d{1,15}$/.test(r.awb) ? Number(r.awb) : r.awb,
      });
      row.height = r.product.length > 26 ? 39 : 26.25;
      HEAD.forEach((_h, i) => Object.assign(row.getCell(i + 1), { border, alignment, font: { name: "Arial", size: 10 } }));
      row.getCell(2).numFmt = "0"; // full waybill number, not 6.9E+13
    }
  }
  return wb;
}

export async function exportClaimsExcel(claims, notInCrm) {
  const wb = await buildClaimsWorkbook(claims, notInCrm);
  const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  saveAs(new Blob([await wb.xlsx.writeBuffer()], { type }), fileName("xlsx"));
}

export function buildClaimsDocument(claims, notInCrm) {
  const cell = (text, { bold = false, fill, span } = {}) =>
    new TableCell({
      columnSpan: span,
      verticalAlign: VerticalAlign.CENTER,
      shading: fill && { type: ShadingType.CLEAR, color: "auto", fill },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: String(text), bold, size: 18 })] })],
    });

  return new Document({
    // One Word section per list, so "Not in CRM" starts on its own page.
    sections: sections(claims, notInCrm).map(({ title, rows }) => ({
      properties: {
        page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 600, bottom: 600, left: 500, right: 500 } },
      },
      children: [
        new Paragraph({ text: `${title} (${rows.length})`, heading: HeadingLevel.HEADING_1 }),
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [cell(""), cell(""), cell(""), cell(GROUP_TITLE, { bold: true, fill: BLUE, span: 3 }), cell(""), cell(""), cell("")],
            }),
            new TableRow({ tableHeader: true, children: HEAD.map((h) => cell(h.label, { bold: true, fill: h.fill })) }),
            ...rows.map((r) => new TableRow({ cantSplit: true, children: HEAD.map((h) => cell(r[h.key])) })),
          ],
        }),
      ],
    })),
  });
}

export async function exportClaimsWord(claims, notInCrm) {
  saveAs(await Packer.toBlob(buildClaimsDocument(claims, notInCrm)), fileName("docx"));
}

/** CSV has no tabs, so "Not in CRM" follows the claims in the same file, under its own heading. */
export function buildClaimsCSV(claims, notInCrm) {
  const lines = sections(claims, notInCrm).flatMap(({ title, rows }, i) => [
    ...(i ? [[]] : []),
    [`${title} (${rows.length})`],
    ["", "", "", GROUP_TITLE],
    HEAD.map((h) => h.label),
    ...rows.map((r) => HEAD.map((h) => r[h.key])),
  ]);
  return Papa.unparse(lines);
}

export function exportClaimsCSV(claims, notInCrm) {
  saveAs(new Blob(["\uFEFF" + buildClaimsCSV(claims, notInCrm)], { type: "text/csv;charset=utf-8" }), fileName("csv"));
}

export function buildClaimsPDF(claims, notInCrm) {
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const total = HEAD.reduce((s, h) => s + h.width, 0);
  const usable = doc.internal.pageSize.getWidth() - 50;

  sections(claims, notInCrm).forEach(({ title, rows }, i) => {
    if (i) doc.addPage(); // each list starts on its own page
    doc.setFontSize(14);
    doc.text(`${title} (${rows.length})`, 25, 30);
    autoTable(doc, {
      startY: 42,
      margin: { left: 25, right: 25, top: 25, bottom: 25 },
      theme: "grid",
      head: [
        ["", "", "", { content: GROUP_TITLE, colSpan: 3, styles: { fillColor: "#" + BLUE } }, "", "", ""],
        HEAD.map((h) => ({ content: h.label, styles: { fillColor: "#" + h.fill } })),
      ],
      body: rows.map((r) => HEAD.map((h) => String(r[h.key]))),
      styles: { fontSize: 8, cellPadding: 4, halign: "center", valign: "middle", textColor: 0, lineColor: 0, lineWidth: 0.7 },
      headStyles: { fillColor: "#FFFFFF", textColor: 0, fontStyle: "bold" },
      columnStyles: Object.fromEntries(HEAD.map((h, c) => [c, { cellWidth: (h.width / total) * usable }])),
      rowPageBreak: "avoid",
    });
  });
  return doc;
}

export function exportClaimsPDF(claims, notInCrm) {
  buildClaimsPDF(claims, notInCrm).save(fileName("pdf"));
}
