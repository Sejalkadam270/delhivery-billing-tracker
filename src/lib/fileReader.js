import Papa from "papaparse";
import * as XLSX from "xlsx";

/** Read a CSV or Excel file into rows (array of arrays). First row = headers. */
export async function readFileRows(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: "" });
  }
  const text = await file.text();
  const { data } = Papa.parse(text.replace(/^\uFEFF/, ""), { skipEmptyLines: true });
  return data;
}
