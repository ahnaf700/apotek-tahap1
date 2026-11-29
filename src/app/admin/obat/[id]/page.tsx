import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { MedicineForm, type MedicineFormInitial } from "../medicine-form";
import { setMedicineActive } from "../actions";
import { formatStock, movementReasonLabel, signedStock } from "@/lib/stock/format";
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
  const { data: moveRows } = await supabase
    .from("stock_movements")
    .select("id, delta, reason, note, actor_id, created_at, medicine_batches(batch_number)")
    .eq("medicine_id", id)
    .order("created_at", { ascending: false })
    .limit(50);
  const moves = (moveRows ?? []) as unknown as {
    id: string; delta: number; reason: string; note: string | null; actor_id: string | null; created_at: string;
    medicine_batches: { batch_number: string } | null;
  }[];
  const actorIds = [...new Set(moves.map((x) => x.actor_id).filter((x): x is string => !!x))];
  const actorNames = new Map<string, string>();
  if (actorIds.length) {
    const { data: ps } = await supabase.from("profiles").select("id, name").in("id", actorIds);
    (ps ?? []).forEach((p) => actorNames.set(p.id, p.name));
  }
  const when = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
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
      <MedicineForm initial={initial} lockFactors={batches.length > 0} />
      <h2>Stok</h2>
      <p>Tersedia untuk dijual: <strong>{formatStock(totalSellable, unitDefs, m.base_unit)}</strong> (urut FEFO: batch paling cepat kedaluwarsa dijual lebih dulu)</p>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
        <thead><tr><th align="left">Batch</th><th align="left">Kedaluwarsa</th><th align="left">Stok</th><th align="left">Ditahan</th><th align="left">Harga beli / {m.base_unit}</th></tr></thead>
        <tbody>
          {batches.map((b) => (
            <tr key={b.id} style={{ borderTop: "1px solid #8884" }}>
              <td>{b.batch_number}</td>
              <td>{b.expiry_date}{b.expiry_date < today ? " (kedaluwarsa)" : ""}</td>
              <td>{formatStock(b.stock_qty, unitDefs, m.base_unit)}</td>
              <td>{b.reserved_qty}</td>
              <td>{b.cost_price_per_base ?? "-"}</td>
            </tr>
          ))}
          {batches.length === 0 && <tr><td colSpan={5}>Belum ada batch.</td></tr>}
        </tbody>
      </table>
      <h3>Riwayat stok</h3>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1rem" }}>
        <thead><tr><th align="left">Waktu</th><th align="left">Batch</th><th align="left">Perubahan</th><th align="left">Alasan</th><th align="left">Catatan</th><th align="left">Pelaku</th></tr></thead>
        <tbody>
          {moves.map((x) => (
            <tr key={x.id} style={{ borderTop: "1px solid #8884" }}>
              <td>{when.format(new Date(x.created_at))}</td>
              <td>{x.medicine_batches?.batch_number ?? "-"}</td>
              <td>{signedStock(x.delta, unitDefs, m.base_unit)}</td>
              <td>{movementReasonLabel(x.reason)}</td>
              <td>{x.note ?? "-"}</td>
              <td>{x.actor_id ? actorNames.get(x.actor_id) ?? "(tidak dikenal)" : "Sistem"}</td>
            </tr>
          ))}
          {moves.length === 0 && <tr><td colSpan={6}>Belum ada pergerakan stok.</td></tr>}
        </tbody>
      </table>
      <p style={{ fontSize: ".85rem" }}>50 pergerakan terakhir. Catatan ini tidak bisa diubah atau dihapus.</p>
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
