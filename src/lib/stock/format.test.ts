import { describe, expect, it } from "vitest";
import { formatStock, unitCostToBase } from "./format";

const units = [
  { name: "strip", factor: 10 },
  { name: "tablet", factor: 1 },
];

describe("formatStock", () => {
  it("memecah ke satuan jual", () => {
    expect(formatStock(25, units)).toBe("2 strip 5 tablet");
  });
  it("hanya menampilkan satuan yang terisi", () => {
    expect(formatStock(30, units)).toBe("3 strip");
  });
  it("nol memakai satuan terkecil", () => {
    expect(formatStock(0, units)).toBe("0 tablet");
  });
  it("urutan satuan masukan tidak berpengaruh dan mendukung tiga tingkat", () => {
    const three = [{ name: "tablet", factor: 1 }, { name: "box", factor: 100 }, { name: "strip", factor: 10 }];
    expect(formatStock(125, three)).toBe("1 box 2 strip 5 tablet");
  });
  it("kurang dari satu satuan besar", () => {
    expect(formatStock(7, units)).toBe("7 tablet");
  });
  it("menolak jumlah negatif atau pecahan", () => {
    expect(() => formatStock(-1, units)).toThrow("INVALID_QTY");
    expect(() => formatStock(1.5, units)).toThrow("INVALID_QTY");
  });
});

describe("unitCostToBase", () => {
  it("harga beli per strip menjadi harga per tablet", () => {
    expect(unitCostToBase(9000, 10)).toBe(900);
  });
  it("membulatkan ke empat desimal", () => {
    expect(unitCostToBase(100, 3)).toBe(33.3333);
  });
});

import { movementReasonLabel, signedStock } from "./format";

describe("movementReasonLabel", () => {
  it("memberi label bahasa Indonesia", () => {
    expect(movementReasonLabel("receive")).toBe("Stok masuk");
    expect(movementReasonLabel("sale")).toBe("Penjualan");
    expect(movementReasonLabel("return")).toBe("Retur");
    expect(movementReasonLabel("adjustment")).toBe("Koreksi");
    expect(movementReasonLabel("writeoff_expired")).toBe("Buang kedaluwarsa");
  });
  it("alasan tak dikenal ditampilkan apa adanya", () => {
    expect(movementReasonLabel("lainnya")).toBe("lainnya");
  });
});

describe("signedStock", () => {
  const u = [{ name: "strip", factor: 10 }, { name: "tablet", factor: 1 }];
  it("tanda + untuk masuk, − untuk keluar", () => {
    expect(signedStock(11, u)).toBe("+1 strip 1 tablet");
    expect(signedStock(-3, u)).toBe("−3 tablet");
    expect(signedStock(-20, u)).toBe("−2 strip");
  });
});

describe("formatStock tanpa satuan berfaktor 1 (temuan peninjau #9)", () => {
  const onlyStrip = [{ name: "strip", factor: 10 }];
  it("sisa yang tidak habis dibagi tetap tampil, tidak hilang", () => {
    expect(formatStock(7, onlyStrip, "tablet")).toBe("7 tablet");
    expect(formatStock(17, onlyStrip, "tablet")).toBe("1 strip 7 tablet");
  });
  it("tanpa nama satuan dasar, sisa tetap tampil", () => {
    expect(formatStock(7, onlyStrip)).toBe("7 satuan dasar");
  });
  it("nol memakai satuan dasar bila ada", () => {
    expect(formatStock(0, onlyStrip, "tablet")).toBe("0 tablet");
  });
});
