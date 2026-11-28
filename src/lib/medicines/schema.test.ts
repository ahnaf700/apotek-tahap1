import { describe, expect, it } from "vitest";
import { medicineSchema } from "./schema";

const valid = {
  name: "Paracetamol 500 mg",
  classification: "free",
  baseUnit: "tablet",
  units: [
    { unitName: "tablet", factorToBase: 1, price: 1000, isDefault: true },
    { unitName: "strip", factorToBase: 10, price: 9000, isDefault: false },
  ],
};

const messages = (input: unknown) => {
  const r = medicineSchema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe("medicineSchema", () => {
  it("menerima data yang valid", () => {
    expect(medicineSchema.safeParse(valid).success).toBe(true);
  });
  it("menolak harga negatif", () => {
    const bad = { ...valid, units: [{ ...valid.units[0], price: -1 }, valid.units[1]] };
    expect(medicineSchema.safeParse(bad).success).toBe(false);
  });
  it("menolak harga dengan lebih dari dua desimal", () => {
    const bad = { ...valid, units: [{ ...valid.units[0], price: 10.505 }, valid.units[1]] };
    expect(medicineSchema.safeParse(bad).success).toBe(false);
  });
  it.each([0, 1.5, -2])("menolak faktor konversi %s", (factor) => {
    const bad = { ...valid, units: [valid.units[0], { ...valid.units[1], factorToBase: factor }] };
    expect(medicineSchema.safeParse(bad).success).toBe(false);
  });
  it("menolak dua satuan default", () => {
    const bad = { ...valid, units: valid.units.map((u) => ({ ...u, isDefault: true })) };
    expect(messages(bad)).toContain("Harus ada tepat satu satuan default");
  });
  it("menolak tanpa satuan default", () => {
    const bad = { ...valid, units: valid.units.map((u) => ({ ...u, isDefault: false })) };
    expect(messages(bad)).toContain("Harus ada tepat satu satuan default");
  });
  it("menolak nama kosong atau hanya spasi", () => {
    expect(medicineSchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(medicineSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
  });
  it("menolak klasifikasi di luar daftar", () => {
    expect(medicineSchema.safeParse({ ...valid, classification: "ajaib" }).success).toBe(false);
  });
  it("mewajibkan satuan dasar ada dengan faktor 1", () => {
    const noBase = { ...valid, units: [{ ...valid.units[1], isDefault: true }] };
    expect(messages(noBase)).toContain("Satuan dasar harus ada di daftar satuan dengan faktor 1");
    const wrongFactor = { ...valid, units: [{ ...valid.units[0], factorToBase: 2 }, valid.units[1]] };
    expect(medicineSchema.safeParse(wrongFactor).success).toBe(false);
  });
  it("menolak nama satuan ganda (tanpa membedakan huruf besar/kecil)", () => {
    const bad = { ...valid, units: [valid.units[0], { ...valid.units[1], unitName: "TABLET" }] };
    expect(medicineSchema.safeParse(bad).success).toBe(false);
  });
  it("mengubah SKU kosong menjadi null dan merapikan spasi", () => {
    const r = medicineSchema.parse({ ...valid, skuCode: "  ", name: "  Obat  " });
    expect(r.skuCode).toBeNull();
    expect(r.name).toBe("Obat");
  });
});
