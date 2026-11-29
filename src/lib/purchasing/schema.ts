import { z } from "zod";
import { unitCostToBase } from "@/lib/stock/format";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal wajib memakai format YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  }, "Tanggal tidak sah");

const purchaseItemSchema = z.object({
  medicineId: z.string().uuid("Obat tidak sah"),
  batchNumber: z.string().trim().min(1, "Nomor batch wajib diisi").max(50, "Nomor batch maksimal 50 karakter"),
  expiryDate: isoDate,
  qty: z.number().int("Jumlah harus bilangan bulat").min(1, "Jumlah harus lebih dari 0").max(2_000_000_000),
  unitName: z.string().trim().min(1, "Satuan wajib dipilih").max(30),
  unitFactor: z.number().int().min(1).max(2_000_000_000),
  costPrice: z.number().finite().min(0, "Harga beli tidak boleh negatif").max(99_999_999, "Harga beli maksimal Rp99.999.999"),
}).superRefine((item, ctx) => {
  if (item.qty * item.unitFactor > 2_000_000_000) {
    ctx.addIssue({ code: "custom", path: ["qty"], message: "Jumlah satuan dasar melebihi batas 2.000.000.000" });
  }
});

export const purchaseInputSchema = z.object({
  supplierId: z.string().uuid("Pemasok wajib dipilih"),
  invoiceNumber: z.string().trim().min(1, "Nomor faktur wajib diisi").max(100, "Nomor faktur maksimal 100 karakter"),
  receivedOn: isoDate,
  note: z.string().trim().max(2000, "Catatan maksimal 2.000 karakter").optional(),
  items: z.array(purchaseItemSchema).min(1, "Faktur harus memiliki minimal satu barang").max(100, "Maksimal 100 baris per faktur"),
});

export type PurchaseInput = z.input<typeof purchaseInputSchema>;
export type PurchaseItemInput = z.output<typeof purchaseItemSchema>;

export function purchaseToBaseItems(items: PurchaseItemInput[]) {
  return items.map((item) => ({
    medicine_id: item.medicineId,
    batch_number: item.batchNumber.trim(),
    expiry_date: item.expiryDate,
    qty_base: item.qty * item.unitFactor,
    cost_per_base: unitCostToBase(item.costPrice, item.unitFactor),
  }));
}
