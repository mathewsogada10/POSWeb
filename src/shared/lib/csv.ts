import type { ProductInput } from "../types/api";

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [],
    row: string[] = [];
  let value = "",
    quoted = false,
    closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        value += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else value += c;
    } else if (c === '"' && value === "" && !closed) quoted = true;
    else if (c === "," || c === "\n" || c === "\r") {
      row.push(value);
      value = "";
      closed = false;
      if (c !== ",") {
        if (row.some((x) => x.trim())) rows.push([...row]);
        row.length = 0;
        if (c === "\r" && text[i + 1] === "\n") i++;
      }
    } else {
      if (closed || c === '"')
        throw new Error("Malformed CSV: unexpected characters around a quote.");
      value += c;
    }
  }
  if (quoted) throw new Error("Malformed CSV: a quoted value is not closed.");
  row.push(value);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
export function productsFromCsv(text: string): ProductInput[] {
  const [header, ...rows] = parseCsv(text.replace(/^\uFEFF/, ""));
  const expected = [
    "sku",
    "name",
    "category",
    "unit",
    "barcodes",
    "sellingPrice",
    "taxRate",
    "reorderLevel",
  ];
  if (!header || header.join(",") !== expected.join(","))
    throw new Error(`CSV headers must be exactly: ${expected.join(",")}`);
  if (!rows.length || rows.length > 500)
    throw new Error("Import between 1 and 500 products per file.");
  const skus = new Set<string>(),
    barcodes = new Set<string>();
  return rows.map((row, i) => {
    if (row.length !== expected.length)
      throw new Error(`Row ${i + 2} has the wrong number of columns.`);
    const [sku, name, category, unit, codes, price, tax, reorder] = row.map(
      (v) => v.trim(),
    );
    if (!sku || !name || !category || !unit || !price || !tax || !reorder)
      throw new Error(`Row ${i + 2} has missing required values.`);
    const sellingPrice = Number(price),
      taxRate = Number(tax),
      reorderLevel = Number(reorder);
    if (
      ![sellingPrice, taxRate, reorderLevel].every(Number.isFinite) ||
      sellingPrice <= 0 ||
      taxRate < 0 ||
      taxRate > 100 ||
      reorderLevel < 0
    )
      throw new Error(`Row ${i + 2} has invalid numeric values.`);
    if (skus.has(sku.toUpperCase()))
      throw new Error(`Duplicate SKU on row ${i + 2}.`);
    skus.add(sku.toUpperCase());
    const aliases = codes.split("|").filter(Boolean);
    for (const barcode of aliases) {
      if (barcodes.has(barcode))
        throw new Error(`Duplicate barcode on row ${i + 2}.`);
      barcodes.add(barcode);
    }
    return {
      sku,
      name,
      category,
      unit,
      barcodes: aliases,
      sellingPrice,
      taxRate,
      reorderLevel,
      active: true,
      version: null,
    };
  });
}
