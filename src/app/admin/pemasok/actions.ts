"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { translatePurchasingError } from "@/lib/purchasing/errors";
import { z } from "zod";

const supplierSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Nama pemasok wajib diisi").max(150),
  phone: z.string().trim().max(50).optional(),
  address: z.string().trim().max(500).optional(),
  note: z.string().trim().max(2000).optional(),
});

export async function saveSupplier(formData: FormData): Promise<void> {
  await requireRole("admin", "pharmacist");
  const input = supplierSchema.safeParse({
    id: formData.get("id") || undefined,
    name: formData.get("name"),
    phone: formData.get("phone") || undefined,
    address: formData.get("address") || undefined,
    note: formData.get("note") || undefined,
  });
  if (!input.success) throw new Error(input.error.issues[0]?.message ?? "Data pemasok tidak sah.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_supplier", {
    p_id: input.data.id ?? null,
    p_name: input.data.name,
    p_phone: input.data.phone ?? null,
    p_address: input.data.address ?? null,
    p_note: input.data.note ?? null,
  });
  if (error) {
    if (error.code === "23505") throw new Error("Nama pemasok sudah terdaftar.");
    throw new Error(translatePurchasingError(error.message));
  }
  revalidatePath("/admin/pemasok");
  revalidatePath("/admin/pembelian/baru");
}

export async function setSupplierActive(formData: FormData): Promise<void> {
  await requireRole("admin", "pharmacist");
  const id = formData.get("id");
  const active = formData.get("active");
  if (typeof id !== "string" || !z.string().uuid().safeParse(id).success || !["true", "false"].includes(String(active))) {
    throw new Error("Data pemasok tidak sah.");
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_supplier_active", { p_id: id, p_active: active === "true" });
  if (error) throw new Error(translatePurchasingError(error.message));
  revalidatePath("/admin/pemasok");
  revalidatePath("/admin/pembelian/baru");
}
