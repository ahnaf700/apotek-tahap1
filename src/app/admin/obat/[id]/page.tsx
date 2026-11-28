import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { MedicineForm, type MedicineFormInitial } from "../medicine-form";
import { setMedicineActive } from "../actions";
import { formatStock } from "@/lib/stock/format";
import { AdjustForm, ReceiveForm } from "./stock-forms";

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

  const { data: batchRows } = await supabase
    .from("medicine_batches")
    .select("id, batch_number, expiry_date, stock_qty, reserved_qty, cost_price_per_base")
    .eq("medicine_id", id)
    .order("expiry_date")
    .order("created_at");
  const batches = (batchRows ?? []) as {
    id: string; batch_number: string; expiry_date: string; stock_qty: number; reserved_qty: number; cost_price_per_base: number | null;
  }[];
  const unitDefs = (m.medicine_units as { unit_name: string; factor_to_base: number }[]).map((u) => ({ name: u.unit_name, factor: u.factor_to_base }));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  const totalSellable = batches.filter((b) => b.expiry_date >= today).reduce((n, b) => n + b.stock_qty - b.reserved_qty, 0);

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
      <h2>Stok</h2>
      <p>Tersedia untuk dijual: <strong>{formatStock(totalSellable, unitDefs)}</strong> (urut FEFO: batch paling cepat kedaluwarsa dijual lebih dulu)</p>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
        <thead><tr><th align="left">Batch</th><th align="left">Kedaluwarsa</th><th align="left">Stok</th><th align="left">Ditahan</th><th align="left">Harga beli / {m.base_unit}</th></tr></thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id} style={{ borderTop: "1px solid #8884" }}>
              <td>{b.batch_number}</td>
              <td>{b.expiry_date}{b.expiry_date < today ? " (kedaluwarsa)" : ""}</td>
              <td>{formatStock(b.stock_qty, unitDefs)}</td>
              <td>{b.reserved_qty}</td>
              <td>{b.cost_price_per_base ?? "-"}</td>
            </tr>
          ))}
          {batches.length === 0 && <tr><td colSpan={5}>Belum ada batch.</td></tr>}
        </tbody>
      </table>
      <h3>Stok masuk</h3>
      <ReceiveForm medicineId={m.id} units={initial.units.map((u) => u.unitName)} />
      <h3>Koreksi stok</h3>
      <AdjustForm baseUnit={m.base_unit} batches={batches.map((b) => ({ id: b.id, label: `${b.batch_number} (exp ${b.expiry_date})` }))} />

      <form action={setMedicineActive.bind(null, m.id, !m.is_active)} style={{ marginTop: "1rem" }}>
        <button type="submit">{m.is_active ? "Nonaktifkan obat" : "Aktifkan obat"}</button>
      </form>
    </main>
  );
}
