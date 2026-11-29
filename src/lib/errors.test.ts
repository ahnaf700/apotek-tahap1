import { describe, expect, it } from "vitest";
import { translateDbError } from "./errors";

describe("translateDbError", () => {
  it.each([
    ["INSUFFICIENT_STOCK", "Stok tidak cukup"],
    ["MEDICINE_NOT_SELLABLE", "Obat tidak aktif atau tidak ditemukan"],
    ["EXPIRY_MISMATCH", "Tanggal kedaluwarsa berbeda dari batch yang sudah ada"],
    ["BELOW_RESERVED", "Stok tidak boleh di bawah jumlah yang sedang ditahan"],
    ["NOTE_REQUIRED", "Catatan wajib diisi"],
    ["FORBIDDEN", "Anda tidak berhak melakukan tindakan ini"],
    ["INVALID_DAYS", "Jumlah hari tidak valid"],
    ["BATCH_NOT_EXPIRED", "Batch belum kedaluwarsa"],
    ["BASE_UNIT_REQUIRED", "Satuan dasar harus ada di daftar satuan dengan isi 1"],
    ["UNIT_FACTOR_LOCKED", "Isi satuan tidak bisa diubah setelah obat memiliki batch"],
    ["phone_format", "Format nomor HP tidak valid"],
    ["BASE_UNIT_LOCKED", "Satuan dasar tidak bisa diganti setelah obat memiliki batch"],
  ])("menerjemahkan %s", (code, text) => {
    expect(translateDbError(code)).toContain(text);
  });

  it("mengenali kode di dalam pesan yang lebih panjang", () => {
    expect(translateDbError("ERROR: INVALID_QTY\nCONTEXT: PL/pgSQL")).toContain("Jumlah harus bilangan bulat lebih dari 0");
  });

  it("menerjemahkan pelanggaran SKU ganda", () => {
    expect(translateDbError('duplicate key value violates unique constraint "medicines_sku_code_key"')).toContain("SKU sudah dipakai");
  });

  it("tidak membocorkan pesan teknis yang tidak dikenal", () => {
    const out = translateDbError('relation "x" does not exist at character 15');
    expect(out).toBe("Terjadi kesalahan. Coba lagi atau hubungi admin.");
    expect(out).not.toContain("relation");
  });
});
