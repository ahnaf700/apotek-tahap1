import { describe, expect, it } from "vitest";
import { purchaseInputSchema, purchaseToBaseItems } from "@/lib/purchasing/schema";

const item = {
  medicineId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  batchNumber: "BATCH-1",
  expiryDate: "2027-12-31",
  qty: 2,
  unitName: "strip",
  unitFactor: 10,
  costPrice: 1250,
};

describe("validasi penerimaan barang", () => {
  it("menerima data valid dan mengubah satuan jual ke dasar", () => {
    const parsed = purchaseInputSchema.safeParse({
      supplierId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      invoiceNumber: "INV-001",
      receivedOn: "2026-11-30",
      note: "",
      items: [item],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(purchaseToBaseItems(parsed.data.items)).toEqual([{
      medicine_id: item.medicineId,
      batch_number: item.batchNumber,
      expiry_date: item.expiryDate,
      qty_base: 20,
      cost_per_base: 125,
    }]);
  });

  it.each([0, -1, 1.5, 2_000_000_001])("menolak jumlah %s", (qty) => {
    expect(purchaseInputSchema.safeParse({
      supplierId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      invoiceNumber: "INV-001",
      receivedOn: "2026-11-30",
      items: [{ ...item, qty }],
    }).success).toBe(false);
  });

  it("menolak jumlah dasar di atas batas database", () => {
    expect(purchaseInputSchema.safeParse({
      supplierId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      invoiceNumber: "INV-001",
      receivedOn: "2026-11-30",
      items: [{ ...item, qty: 200_000_001, unitFactor: 10 }],
    }).success).toBe(false);
  });

  it("menolak tanggal tidak sah dan harga beli di atas batas", () => {
    const base = { supplierId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", invoiceNumber: "INV-001", items: [item] };
    expect(purchaseInputSchema.safeParse({ ...base, receivedOn: "2026-02-30" }).success).toBe(false);
    expect(purchaseInputSchema.safeParse({ ...base, receivedOn: "2026-11-30", items: [{ ...item, costPrice: 100_000_000 }] }).success).toBe(false);
  });

  it("menolak tanggal batch tidak sah", () => {
    expect(purchaseInputSchema.safeParse({
      supplierId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      invoiceNumber: "INV-001",
      receivedOn: "2026-11-30",
      items: [{ ...item, expiryDate: "2027-02-30" }],
    }).success).toBe(false);
  });
});
