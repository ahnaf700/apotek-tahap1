import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { CLASSIFICATION_LABELS } from "@/lib/medicines/schema";

type Row = {
  id: string;
  name: string;
  sku_code: string | null;
  active_ingredient: string | null;
  classification: keyof typeof CLASSIFICATION_LABELS;
  is_active: boolean;
  medicine_units: { unit_name: string; price: number; is_default: boolean }[];
};

// Membuang karakter yang punya arti khusus pada filter PostgREST agar pencarian tidak bisa "menyuntik" filter.
const cleanQuery = (q: string) => q.replace(/[,()%*\\"]/g, " ").trim();

export default async function ObatPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireRole("admin", "pharmacist");
  const { q = "" } = await searchParams;
  const term = cleanQuery(q);

  const supabase = await createClient();
  let query = supabase
    .from("medicines")
    .select("id, name, sku_code, active_ingredient, classification, is_active, medicine_units(unit_name, price, is_default)")
    .order("name")
    .limit(200);
  if (term) {
    query = query.or(`name.ilike.%${term}%,active_ingredient.ilike.%${term}%,sku_code.ilike.%${term}%`);
  }
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as Row[];

  return (
    <main>
      <h1>Obat</h1>
      <form method="get" style={{ display: "flex", gap: ".5rem", marginBottom: "1rem" }}>
        <input name="q" defaultValue={q} placeholder="Cari nama, zat aktif, atau SKU" style={{ flex: 1, padding: ".5rem" }} />
        <button type="submit">Cari</button>
        <Link href="/admin/obat/baru">+ Obat baru</Link>
      </form>
      {error && <p role="alert">Gagal memuat data obat.</p>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr><th align="left">Nama</th><th align="left">Zat aktif</th><th align="left">Klasifikasi</th><th align="left">Harga</th><th align="left">Status</th></tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const unit = m.medicine_units.find((u) => u.is_default);
            return (
              <tr key={m.id} style={{ borderTop: "1px solid #8884" }}>
                <td><Link href={`/admin/obat/${m.id}`}>{m.name}</Link>{m.sku_code ? ` (${m.sku_code})` : ""}</td>
                <td>{m.active_ingredient ?? "-"}</td>
                <td>{CLASSIFICATION_LABELS[m.classification]}</td>
                <td>{unit ? `Rp ${Number(unit.price).toLocaleString("id-ID")} / ${unit.unit_name}` : "-"}</td>
                <td>{m.is_active ? "Aktif" : "Nonaktif"}</td>
              </tr>
            );
          })}
          {rows.length === 0 && <tr><td colSpan={5}>Tidak ada obat.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
