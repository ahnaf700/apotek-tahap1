/**
 * Pengaman tes yang MENULIS data (src/integration). Tes itu meninggalkan obat dan pergerakan stok uji,
 * dan buku besar sengaja tidak bisa dihapus, jadi hanya boleh jalan terhadap database lokal.
 * Gagal tertutup: bentuk URL yang tidak dikenali ditolak. Pesan galat tidak pernah memuat kata sandi.
 *
 * Diurai dengan regex karena URL bawaan Node menolak bentuk soket Postgres: postgresql://user:@/db?host=/tmp/soket
 */
export function assertSafeTestDatabase(url: string | undefined): void {
  if (!url) throw new Error("DATABASE_URL belum diisi.");
  const m = url.match(/^postgres(?:ql)?:\/\/(?:[^@/?]*@)?([^/?]*)(?:\/[^?]*)?(?:\?(.*))?$/);
  if (!m) throw new Error("DATABASE_URL tidak valid.");

  const hostPort = m[1];
  const socketDir = new URLSearchParams(m[2] ?? "").get("host");
  const host = hostPort.replace(/:\d+$/, "").replace(/^\[|\]$/g, "");

  const local =
    (socketDir?.startsWith("/") ?? false) ||
    ["localhost", "127.0.0.1", "::1"].includes(host) ||
    (host === "" && !socketDir);
  if (!local) {
    throw new Error(
      `DATABASE_URL bukan database lokal (host: ${host || socketDir}). ` +
        "Tes ini menulis data yang tidak bisa dihapus. Jalankan: python3 supabase/tests/run.py --serve",
    );
  }
}
