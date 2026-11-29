import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

type Receipt = {
  id: string;
  invoice_number: string;
  received_on: string;
  created_at: string;
  supplier: { name: string } | null;
  actor: { name: string } | null;
  items: { id: string }[];
};

export default async function PembelianPage() {
  await requireRole("admin", "pharmacist");
  const supabase = await createClient();
  const { data, error } = await supabase.from("purchase_receipts")
    .select("id, invoice_number, received_on, created_at, supplier:suppliers(name), actor:profiles!purchase_receipts_created_by_fkey(name), items:purchase_receipt_items(id)")
    .order("created_at", { ascending: false }).limit(100);
  const receipts = (data ?? []) as unknown as Receipt[];

  return (
    <main>
      <h1>Penerimaan barang</h1>
      <p><Link href="/admin/pembelian/baru">+ Catat faktur penerimaan</Link> · <Link href="/admin/pemasok">Kelola pemasok</Link></p>
      {error && <p role="alert">Gagal memuat riwayat faktur.</p>}
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th align="left">Waktu dicatat</th><th align="left">Pemasok</th><th align="left">Nomor faktur</th><th align="left">Tanggal terima</th><th align="right">Baris</th><th align="left">Pelaku</th></tr></thead>
        <tbody>
          {receipts.map((receipt) => (
            <tr key={receipt.id} style={{ borderTop: "1px solid #8884" }}>
              <td>{new Date(receipt.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}</td>
              <td>{receipt.supplier?.name ?? "Pemasok tidak ditemukan"}</td>
              <td>{receipt.invoice_number}</td>
              <td>{receipt.received_on}</td>
              <td align="right">{receipt.items.length}</td>
              <td>{receipt.actor?.name ?? "Sistem"}</td>
            </tr>
          ))}
          {receipts.length === 0 && !error && <tr><td colSpan={6}>Belum ada faktur penerimaan.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
