import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { saveSupplier, setSupplierActive } from "./actions";

type Supplier = { id: string; name: string; phone: string | null; address: string | null; note: string | null; is_active: boolean };

export default async function PemasokPage() {
  await requireRole("admin", "pharmacist");
  const supabase = await createClient();
  const { data, error } = await supabase.from("suppliers")
    .select("id, name, phone, address, note, is_active").order("name");
  const suppliers = (data ?? []) as Supplier[];

  return (
    <main>
      <h1>Pemasok</h1>
      {error && <p role="alert">Gagal memuat daftar pemasok.</p>}
      <section>
        <h2>Tambah pemasok</h2>
        <form action={saveSupplier} style={{ display: "grid", gap: ".6rem", maxWidth: "36rem" }}>
          <label>Nama <input name="name" required maxLength={150} /></label>
          <label>Telepon <input name="phone" maxLength={50} /></label>
          <label>Alamat <input name="address" maxLength={500} /></label>
          <label>Catatan <textarea name="note" maxLength={2000} /></label>
          <button type="submit">Simpan pemasok</button>
        </form>
      </section>
      <h2 style={{ marginTop: "2rem" }}>Daftar pemasok</h2>
      <div style={{ display: "grid", gap: "1rem" }}>
        {suppliers.map((supplier) => (
          <section key={supplier.id} style={{ borderTop: "1px solid #8884", paddingTop: "1rem" }}>
            <form action={saveSupplier} style={{ display: "grid", gap: ".5rem", maxWidth: "36rem" }}>
              <input type="hidden" name="id" value={supplier.id} />
              <label>Nama <input name="name" defaultValue={supplier.name} required maxLength={150} /></label>
              <label>Telepon <input name="phone" defaultValue={supplier.phone ?? ""} maxLength={50} /></label>
              <label>Alamat <input name="address" defaultValue={supplier.address ?? ""} maxLength={500} /></label>
              <label>Catatan <textarea name="note" defaultValue={supplier.note ?? ""} maxLength={2000} /></label>
              <div style={{ display: "flex", gap: ".75rem", alignItems: "center" }}>
                <button type="submit">Simpan perubahan</button>
                <span>{supplier.is_active ? "Aktif" : "Nonaktif"}</span>
              </div>
            </form>
            <form action={setSupplierActive} style={{ marginTop: ".4rem" }}>
              <input type="hidden" name="id" value={supplier.id} />
              <input type="hidden" name="active" value={supplier.is_active ? "false" : "true"} />
              <button type="submit">{supplier.is_active ? "Nonaktifkan" : "Aktifkan kembali"}</button>
            </form>
          </section>
        ))}
        {suppliers.length === 0 && !error && <p>Belum ada pemasok.</p>}
      </div>
    </main>
  );
}
