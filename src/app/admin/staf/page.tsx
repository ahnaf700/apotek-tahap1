import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { activateStaff, deactivateStaff } from "./actions";
import { StaffForm } from "./staff-form";

const ROLE_LABEL: Record<string, string> = { admin: "Admin", pharmacist: "Apoteker", cashier: "Kasir" };

export default async function StafPage() {
  const session = await requireRole("admin");
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, name, phone_number, role, is_active")
    .neq("role", "patient")
    .order("name");
  const staff = (data ?? []) as { id: string; name: string; phone_number: string; role: string; is_active: boolean }[];

  return (
    <main>
      <h1>Staf</h1>
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "1.5rem" }}>
        <thead><tr><th align="left">Nama</th><th align="left">Nomor HP</th><th align="left">Peran</th><th align="left">Status</th><th /></tr></thead>
        <tbody>
          {staff.map((s) => (
            <tr key={s.id} style={{ borderTop: "1px solid #8884" }}>
              <td>{s.name}</td>
              <td>{s.phone_number}</td>
              <td>{ROLE_LABEL[s.role] ?? s.role}</td>
              <td>{s.is_active ? "Aktif" : "Nonaktif"}</td>
              <td>
                {s.is_active && s.id !== session.userId && (
                  <form action={deactivateStaff.bind(null, s.id)}><button type="submit">Nonaktifkan</button></form>
                )}
                {!s.is_active && (
                  <form action={activateStaff.bind(null, s.id)}><button type="submit">Aktifkan kembali</button></form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>Tambah staf</h2>
      <StaffForm />
    </main>
  );
}
