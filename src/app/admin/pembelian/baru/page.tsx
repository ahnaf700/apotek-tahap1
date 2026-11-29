import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { PurchaseForm } from "./form";

type Supplier = { id: string; name: string };
type Medicine = { id: string; name: string; sku_code: string | null; base_unit: string; medicine_units: { unit_name: string; factor_to_base: number }[] };

function jakartaToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export default async function PembelianBaruPage() {
  await requireRole("admin", "pharmacist");
  const supabase = await createClient();
  const [supplierResult, medicineResult] = await Promise.all([
    supabase.from("suppliers").select("id, name").eq("is_active", true).order("name"),
    supabase.from("medicines").select("id, name, sku_code, base_unit, medicine_units(unit_name, factor_to_base)").eq("is_active", true).order("name").limit(500),
  ]);
  return (
    <main>
      <h1>Faktur penerimaan baru</h1>
      {(supplierResult.error || medicineResult.error) && <p role="alert">Gagal memuat pemasok atau obat.</p>}
      <PurchaseForm suppliers={(supplierResult.data ?? []) as Supplier[]} medicines={(medicineResult.data ?? []) as unknown as Medicine[]} today={jakartaToday()} />
    </main>
  );
}
