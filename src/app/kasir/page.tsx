import { requireRole } from "@/lib/auth/session";

export default async function KasirPage() {
  await requireRole("cashier", "pharmacist", "admin");
  return (
    <main>
      <h1>Kasir</h1>
      <p>Layar kasir akan tersedia di Tahap 2.</p>
    </main>
  );
}
