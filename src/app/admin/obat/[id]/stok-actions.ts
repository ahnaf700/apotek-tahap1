"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { translateDbError } from "@/lib/errors";
import { unitCostToBase } from "@/lib/stock/format";
import { adjustSchema, receiveSchema, type AdjustInput, type ReceiveInput } from "@/lib/stock/schema";

const MAX_INT = 2_000_000_000;

/** Stok masuk. Jumlah dan harga beli diberikan per satuan jual, disimpan per satuan dasar. */
export async function receiveStockAction(input: ReceiveInput): Promise<{ error?: string }> {
  await requireRole("admin", "pharmacist");
  const parsed = receiveSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  const v = parsed.data;

  const supabase = await createClient();
  const { data: unit } = await supabase
    .from("medicine_units")
    .select("factor_to_base")
    .eq("medicine_id", v.medicineId)
    .eq("unit_name", v.unit)
    .maybeSingle();
  if (!unit) return { error: "Satuan tidak ditemukan untuk obat ini." };

  const qtyBase = v.qty * unit.factor_to_base;
  if (qtyBase > MAX_INT) return { error: "Jumlah terlalu besar." };

  const { error } = await supabase.rpc("receive_stock", {
    p_medicine_id: v.medicineId,
    p_batch_number: v.batchNumber,
    p_expiry_date: v.expiryDate,
    p_qty: qtyBase,
    p_cost_price: unitCostToBase(v.costPrice, unit.factor_to_base),
  });
  if (error) return { error: translateDbError(error.message) };

  revalidatePath(`/admin/obat/${v.medicineId}`);
  return {};
}

/** Koreksi stok manual; jumlah dalam satuan dasar. Catatan wajib. */
export async function adjustStockAction(input: AdjustInput): Promise<{ error?: string }> {
  await requireRole("admin", "pharmacist");
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data tidak valid" };
  const v = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase.rpc("adjust_stock", {
    p_batch_id: v.batchId,
    p_delta: v.delta,
    p_reason: v.reason,
    p_note: v.note,
  });
  if (error) return { error: translateDbError(error.message) };

  revalidatePath("/admin/obat", "layout");
  return {};
}
