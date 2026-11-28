import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { summarizeChange } from "@/lib/audit/summary";

type Log = {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  created_at: string;
};

const ENTITY: Record<string, string> = { medicines: "Obat", medicine_units: "Satuan/harga", profiles: "Pengguna" };
const fmt = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

export default async function AuditPage() {
  await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100);
  const logs = (data ?? []) as Log[];

  const actorIds = [...new Set(logs.map((l) => l.actor_id).filter((x): x is string => !!x))];
  const names = new Map<string, string>();
  if (actorIds.length) {
    const { data: ps } = await supabase.from("profiles").select("id, name").in("id", actorIds);
    (ps ?? []).forEach((p) => names.set(p.id, p.name));
  }

  return (
    <main>
      <h1>Audit</h1>
      <p>100 perubahan terakhir. Catatan ini tidak bisa diubah atau dihapus.</p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead><tr><th align="left">Waktu</th><th align="left">Pelaku</th><th align="left">Data</th><th align="left">Perubahan</th></tr></thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id} style={{ borderTop: "1px solid #8884", verticalAlign: "top" }}>
              <td>{fmt.format(new Date(l.created_at))}</td>
              <td>{l.actor_id ? names.get(l.actor_id) ?? "(akun tidak dikenal)" : "Sistem"}</td>
              <td>{ENTITY[l.entity_type] ?? l.entity_type}</td>
              <td>{summarizeChange(l.action, l.before, l.after)}</td>
            </tr>
          ))}
          {logs.length === 0 && <tr><td colSpan={4}>Belum ada catatan.</td></tr>}
        </tbody>
      </table>
    </main>
  );
}
