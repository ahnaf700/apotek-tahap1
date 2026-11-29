"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { translatePurchasingError } from "@/lib/purchasing/errors";
import { purchaseInputSchema, purchaseToBaseItems, type PurchaseInput } from "@/lib/purchasing/schema";

function jakartaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

export async function createPurchaseReceipt(input: PurchaseInput): Promise<{ id: string } | { error: string }> {
  await requireRole("admin", "pharmacist");
  const parsed = purchaseInputSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Data faktur tidak sah." };
  const data = parsed.data;
  if (data.receivedOn > jakartaToday()) return { error: "Tanggal penerimaan tidak boleh di masa depan." };
  if (data.items.some((item) => item.expiryDate < jakartaToday())) return { error: "Batch kedaluwarsa tidak dapat diterima." };

  const supabase = await createClient();
  const medicineIds = [...new Set(data.items.map((item) => item.medicineId))];
  const { data: units, error: unitsError } = await supabase
    .from("medicine_units")
    .select("medicine_id, unit_name, factor_to_base")
    .in("medicine_id", medicineIds);
  if (unitsError) return { error: "Gagal memeriksa satuan obat." };

  const verifiedItems = data.items.map((item) => {
    const unit = units?.find((candidate) => candidate.medicine_id === item.medicineId
      && candidate.unit_name.toLocaleLowerCase("id-ID") === item.unitName.toLocaleLowerCase("id-ID"));
    if (!unit || Number(unit.factor_to_base) !== item.unitFactor) return null;
    return { ...item, unitFactor: Number(unit.factor_to_base) };
  });
  if (verifiedItems.some((item) => item === null)) return { error: "Satuan obat berubah. Muat ulang halaman dan coba lagi." };
  const safeItems = verifiedItems.filter((item): item is NonNullable<typeof item> => item !== null);

  const { data: id, error } = await supabase.rpc("receive_purchase", {
    p_supplier_id: data.supplierId,
    p_invoice: data.invoiceNumber,
    p_received_on: data.receivedOn,
    p_note: data.note?.trim() || null,
    p_items: purchaseToBaseItems(safeItems),
  });
  if (error) return { error: translatePurchasingError(error.message) };
  revalidatePath("/admin/pembelian");
  revalidatePath("/admin/pembelian/baru");
  revalidatePath("/admin/obat");
  return { id: id as string };
}
