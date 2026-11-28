"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { translateDbError } from "@/lib/errors";
import { medicineSchema, type MedicineInput } from "@/lib/medicines/schema";

export async function saveMedicine(input: MedicineInput): Promise<{ id: string } | { error: string }> {
  await requireRole("admin", "pharmacist");

  const parsed = medicineSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  const m = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_medicine", {
    p_id: m.id ?? null,
    p_sku: m.skuCode,
    p_name: m.name,
    p_ingredient: m.activeIngredient,
    p_classification: m.classification,
    p_base_unit: m.baseUnit,
    p_description: m.description,
    p_units: m.units.map((u) => ({
      unit_name: u.unitName,
      factor_to_base: u.factorToBase,
      price: u.price,
      is_default: u.isDefault,
    })),
  });
  if (error) return { error: translateDbError(error.message) };

  revalidatePath("/admin/obat");
  return { id: data as string };
}

/** Obat tidak pernah dihapus, hanya dinonaktifkan (stok dan riwayatnya tetap ada). */
export async function setMedicineActive(id: string, active: boolean): Promise<void> {
  await requireRole("admin", "pharmacist");
  const supabase = await createClient();
  const { error } = await supabase.from("medicines").update({ is_active: active }).eq("id", id);
  if (error) throw new Error(translateDbError(error.message));
  revalidatePath("/admin/obat");
  revalidatePath(`/admin/obat/${id}`);
}
