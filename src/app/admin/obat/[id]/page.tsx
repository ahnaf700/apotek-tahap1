import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { MedicineForm, type MedicineFormInitial } from "../medicine-form";
import { setMedicineActive } from "../actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function ObatDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("admin", "pharmacist");
  const { id } = await params;

  if (id === "baru") {
    return (
      <main>
        <p><Link href="/admin/obat">← Daftar obat</Link></p>
        <h1>Obat baru</h1>
        <MedicineForm />
      </main>
    );
  }
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: m } = await supabase
    .from("medicines")
    .select("id, sku_code, name, active_ingredient, classification, base_unit, description, is_active, medicine_units(unit_name, factor_to_base, price, is_default)")
    .eq("id", id)
    .maybeSingle();
  if (!m) notFound();

  const initial: MedicineFormInitial = {
    id: m.id,
    skuCode: m.sku_code ?? "",
    name: m.name,
    activeIngredient: m.active_ingredient ?? "",
    classification: m.classification,
    baseUnit: m.base_unit,
    description: m.description ?? "",
    units: (m.medicine_units as { unit_name: string; factor_to_base: number; price: number; is_default: boolean }[])
      .sort((a, b) => a.factor_to_base - b.factor_to_base)
      .map((u) => ({ unitName: u.unit_name, factorToBase: u.factor_to_base, price: Number(u.price), isDefault: u.is_default })),
  };

  return (
    <main>
      <p><Link href="/admin/obat">← Daftar obat</Link></p>
      <h1>{m.name} {m.is_active ? "" : "(nonaktif)"}</h1>
      <MedicineForm initial={initial} />
      <form action={setMedicineActive.bind(null, m.id, !m.is_active)} style={{ marginTop: "1rem" }}>
        <button type="submit">{m.is_active ? "Nonaktifkan obat" : "Aktifkan obat"}</button>
      </form>
    </main>
  );
}
