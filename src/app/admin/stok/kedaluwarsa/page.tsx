import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

type Row = {
  batch_id: string;
  medicine_id: string;
  medicine_name: string;
  batch_number: string;
  expiry_date: string;
  days_left: number;
  stock_qty: number;
};

const TABS = [
  { key: "30", label: "30 hari" },
  { key: "60", label: "60 hari" },
  { key: "90", label: "90 hari" },
  { key: "lewat", label: "Sudah kedaluwarsa" },
] as const;

export default async function KedaluwarsaPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireRole("admin", "pharmacist");
  const { tab: raw } = await searchParams;
  const tab = TABS.some((t) => t.key === raw) ? (raw as (typeof TABS)[number]["key"]) : "30";

  const supabase = await createClient();
  const { data, error } =
    tab === "lewat"
      ? await supabase.rpc("batches_expired")
      : await supabase.rpc("batches_expiring", { p_days: Number(tab) });
  const rows = (data ?? []) as Row[];

  return (
    <main>
      <h1>Peringatan kedaluwarsa</h1>
      <p style={{ display: "flex", gap: "1rem" }}>
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/stok/kedaluwarsa?tab=${t.key}`} style={{ fontWeight: t.key === tab ? 700 : 400 }}>
            {t.label}
          </Link>
        ))}
      </p>
      {error && <p role="alert">Gagal memuat data.</p>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr><th align="left">Obat</th><th align="left">Batch</th><th align="left">Kedaluwarsa</th><th align="left">Sisa hari</th><th align="left">Stok</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.batch_id} style={{ borderTop: "1px solid #8884" }}>
              <td><Link href={`/admin/obat/${r.medicine_id}`}>{r.medicine_name}</Link></td>
              <td>{r.batch_number}</td>
              <td>{r.expiry_date}</td>
              <td>{r.days_left < 0 ? `lewat ${-r.days_left} hari` : `${r.days_left} hari`}</td>
              <td>{r.stock_qty}</td>
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={5}>Tidak ada batch.</td></tr>}
        </tbody>
      </table>
      <p style={{ fontSize: ".85rem" }}>Stok dalam satuan dasar. Batch yang sudah kedaluwarsa tidak bisa dijual; buang lewat Koreksi stok → Buang kedaluwarsa.</p>
    </main>
  );
}
