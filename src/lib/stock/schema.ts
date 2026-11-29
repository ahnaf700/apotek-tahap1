import { z } from "zod";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal harus berformat TTTT-BB-HH")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Tanggal tidak valid");

export const receiveSchema = z.object({
  medicineId: z.string().uuid(),
  batchNumber: z.string().trim().min(1, "Nomor batch wajib diisi").max(50),
  expiryDate: isoDate,
  qty: z.number().int("Jumlah harus bilangan bulat").positive("Jumlah harus lebih dari 0"),
  unit: z.string().trim().min(1, "Satuan wajib dipilih"),
  costPrice: z.number().min(0, "Harga beli tidak boleh negatif").max(99_999_999, "Harga beli terlalu besar"),
});
export type ReceiveInput = z.input<typeof receiveSchema>;

export const adjustSchema = z
  .object({
    batchId: z.string().uuid(),
    delta: z
      .number()
      .int("Jumlah harus bilangan bulat")
      .refine((n) => n !== 0, "Jumlah koreksi tidak boleh 0"),
    reason: z.enum(["adjustment", "writeoff_expired"], { error: "Alasan tidak dikenal" }),
    note: z.string().trim().min(1, "Catatan wajib diisi").max(500),
  })
  .refine((v) => v.reason !== "writeoff_expired" || v.delta < 0, {
    path: ["delta"],
    message: "Penghapusan kedaluwarsa harus mengurangi stok",
  });
export type AdjustInput = z.input<typeof adjustSchema>;
