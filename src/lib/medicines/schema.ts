import { z } from "zod";

export const CLASSIFICATIONS = [
  "free",
  "limited_free",
  "hard",
  "narcotic_psychotropic",
  "medical_device",
] as const;

export const CLASSIFICATION_LABELS: Record<(typeof CLASSIFICATIONS)[number], string> = {
  free: "Obat bebas",
  limited_free: "Obat bebas terbatas",
  hard: "Obat keras (wajib resep)",
  narcotic_psychotropic: "Narkotika/psikotropika (wajib resep)",
  medical_device: "Alat kesehatan",
};

const optionalText = (max: number) =>
  z.string().trim().max(max).nullish().transform((v) => (v ? v : null));

const unitSchema = z.object({
  unitName: z.string().trim().min(1, "Nama satuan wajib diisi").max(30),
  factorToBase: z.number().int("Faktor konversi harus bilangan bulat").positive("Faktor konversi harus lebih dari 0"),
  price: z
    .number()
    .min(0, "Harga tidak boleh negatif")
    .max(9_999_999_999.99, "Harga terlalu besar")
    .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, "Harga maksimal dua angka desimal"),
  isDefault: z.boolean(),
});

export const medicineSchema = z
  .object({
    id: z.string().uuid().optional(),
    skuCode: optionalText(50),
    name: z.string().trim().min(1, "Nama obat wajib diisi").max(150),
    activeIngredient: optionalText(150),
    classification: z.enum(CLASSIFICATIONS, { error: "Klasifikasi tidak dikenal" }),
    baseUnit: z.string().trim().min(1, "Satuan dasar wajib diisi").max(30),
    description: optionalText(2000),
    units: z.array(unitSchema).min(1, "Minimal satu satuan"),
  })
  .superRefine((m, ctx) => {
    const defaults = m.units.filter((u) => u.isDefault).length;
    if (defaults !== 1) {
      ctx.addIssue({ code: "custom", path: ["units"], message: "Harus ada tepat satu satuan default" });
    }
    const names = m.units.map((u) => u.unitName.toLowerCase());
    if (new Set(names).size !== names.length) {
      ctx.addIssue({ code: "custom", path: ["units"], message: "Nama satuan tidak boleh ganda" });
    }
    const base = m.units.find((u) => u.unitName.toLowerCase() === m.baseUnit.toLowerCase());
    if (!base || base.factorToBase !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["baseUnit"],
        message: "Satuan dasar harus ada di daftar satuan dengan faktor 1",
      });
    }
  });

export type MedicineInput = z.input<typeof medicineSchema>;
export type MedicineData = z.output<typeof medicineSchema>;
