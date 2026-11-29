import { describe, expect, it } from "vitest";
import { adjustSchema, receiveSchema } from "./schema";

const receive = {
  medicineId: "3b241101-e2bb-4255-8caf-4136c566a962",
  batchNumber: "B-001",
  expiryDate: "2027-12-31",
  qty: 5,
  unit: "strip",
  costPrice: 9000,
};
const adjust = {
  batchId: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
  delta: -3,
  reason: "adjustment" as const,
  note: "rusak",
};

describe("receiveSchema", () => {
  it("menerima data valid", () => expect(receiveSchema.safeParse(receive).success).toBe(true));
  it.each([0, -1, 1.5])("menolak jumlah %s", (qty) => {
    expect(receiveSchema.safeParse({ ...receive, qty }).success).toBe(false);
  });
  it("menolak harga beli negatif", () => {
    expect(receiveSchema.safeParse({ ...receive, costPrice: -1 }).success).toBe(false);
  });
  it.each(["31-12-2027", "2027-13-45", "2027-02-30", ""])("menolak tanggal %s", (expiryDate) => {
    expect(receiveSchema.safeParse({ ...receive, expiryDate }).success).toBe(false);
  });
  it("harga beli mengikuti batas kolom database (numeric(12,4) per satuan dasar)", () => {
    expect(receiveSchema.safeParse({ ...receive, costPrice: 99_999_999 }).success).toBe(true);
    expect(receiveSchema.safeParse({ ...receive, costPrice: 100_000_000 }).success).toBe(false);
  });
  it("menolak nomor batch kosong", () => {
    expect(receiveSchema.safeParse({ ...receive, batchNumber: "  " }).success).toBe(false);
  });
});

describe("adjustSchema", () => {
  it("menerima data valid", () => expect(adjustSchema.safeParse(adjust).success).toBe(true));
  it.each([0, 1.5])("menolak delta %s", (delta) => {
    expect(adjustSchema.safeParse({ ...adjust, delta }).success).toBe(false);
  });
  it("menolak catatan kosong", () => {
    expect(adjustSchema.safeParse({ ...adjust, note: "   " }).success).toBe(false);
  });
  it("menolak alasan di luar daftar", () => {
    expect(adjustSchema.safeParse({ ...adjust, reason: "sale" }).success).toBe(false);
  });
  it("penghapusan kedaluwarsa harus mengurangi stok", () => {
    expect(adjustSchema.safeParse({ ...adjust, reason: "writeoff_expired", delta: 2 }).success).toBe(false);
    expect(adjustSchema.safeParse({ ...adjust, reason: "writeoff_expired", delta: -2 }).success).toBe(true);
  });
});
