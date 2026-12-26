import Papa from "papaparse";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun,
  WidthType, PageOrientation, HeadingLevel,
} from "docx";
import { saveAs } from "file-saver";
import { toTableData } from "./columns.js";

const TITLE = "Delhivery Billing Tracker - Overcharged shipments";
const fileName = (ext, name = "overcharged") =>
  `delhivery-${name}-${new Date().toISOString().slice(0, 10)}.${ext}`;

function summaryLine(stats) {
  return (
    `Overcharged AWBs: ${stats.overcharged} | Extra freight: Rs ${stats.extraFreight.toFixed(2)} | ` +
    `Extra total: Rs ${stats.extraTotal.toFixed(2)}`
  );
}

// opts: { columns, name } to export a different table (e.g. the multiple-product list).
export function exportCSV(rows, opts = {}) {
  const { head, body } = toTableData(rows, opts.columns);
  const csv = Papa.unparse([head, ...body]);
  saveAs(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }), fileName("csv", opts.name));
}

export function exportExcel(rows, opts = {}) {
  const { head, body } = toTableData(rows, opts.columns);
  const ws = XLSX.utils.aoa_to_sheet([
    head,
    ...body.map((r) => r.map((v) => (v !== "" && !isNaN(v) && !/^\d{10,}$/.test(v) ? Number(v) : v))),
  ]);
  ws["!cols"] = head.map((h) => ({ wch: Math.max(12, h.length + 2) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (opts.name || "Overcharged").slice(0, 31));
  XLSX.writeFile(wb, fileName("xlsx", opts.name));
}

// opts: { columns, name, title, summary } to export a list instead of the comparison (stats unused then).
export function exportPDF(rows, stats, opts = {}) {
  const { head, body } = toTableData(rows, opts.columns);
  // The built-in PDF font has no rupee sign.
  const pdfText = (s) => s.replace(/₹/g, "Rs ");
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a3" });
  doc.setFontSize(14);
  doc.text(pdfText(opts.title || TITLE), 30, 30);
  doc.setFontSize(9);
  doc.text(opts.summary || summaryLine(stats), 30, 46);
  autoTable(doc, {
    head: [head],
    body,
    startY: 58,
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [35, 35, 35] },
    margin: { left: 20, right: 20 },
  });
  doc.save(fileName("pdf", opts.name));
}

export async function exportWord(rows, stats, opts = {}) {
  const { head, body } = toTableData(rows, opts.columns);
  const cell = (text, bold = false) =>
    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold, size: 14 })] })] });
  const table = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: head.map((h) => cell(h, true)) }),
      ...body.map((r) => new TableRow({ children: r.map((v) => cell(v)) })),
    ],
  });
  const doc = new Document({
    sections: [
      {
        properties: { page: { size: { orientation: PageOrientation.LANDSCAPE }, margin: { top: 500, bottom: 500, left: 400, right: 400 } } },
        children: [
          new Paragraph({ text: opts.title || TITLE, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({ text: opts.summary || summaryLine(stats) }),
          table,
        ],
      },
    ],
  });
  saveAs(await Packer.toBlob(doc), fileName("docx", opts.name));
}
