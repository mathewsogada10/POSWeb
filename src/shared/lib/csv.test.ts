import { describe, expect, it } from "vitest";
import { parseCsv, productsFromCsv } from "./csv";

const header =
  "sku,name,category,unit,barcodes,sellingPrice,taxRate,reorderLevel\r\n";
describe("catalog CSV", () => {
  it("preserves leading zero barcodes and quoted commas, quotes and line breaks", () => {
    const [product] = productsFromCsv(
      header +
        'R1,"Rice, ""premium""\n1kg",Pantry,each,00123|00456,125.50,16,2',
    );
    expect(product.barcodes).toEqual(["00123", "00456"]);
    expect(product.name).toBe('Rice, "premium"\n1kg');
    expect(product.sellingPrice).toBe(125.5);
  });
  it("rejects malformed, duplicate and invalid rows before upload", () => {
    expect(() => parseCsv('"unterminated')).toThrow("not closed");
    expect(() => parseCsv('"closed"junk')).toThrow("Malformed");
    expect(() =>
      productsFromCsv(
        header + "a,A,Pantry,each,001,10,0,1\na,B,Pantry,each,002,10,0,1",
      ),
    ).toThrow("Duplicate SKU");
    expect(() =>
      productsFromCsv(
        header + "a,A,Pantry,each,001,10,0,1\nb,B,Pantry,each,001,10,0,1",
      ),
    ).toThrow("Duplicate barcode");
    expect(() => productsFromCsv(header + "a,A,Pantry,each,,NaN,0,1")).toThrow(
      "numeric",
    );
    expect(() => productsFromCsv(header)).toThrow("between 1 and 500");
  });
});
