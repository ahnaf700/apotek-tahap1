import type { SupabaseClient } from "@supabase/supabase-js";
import type { StaffStore } from "./create-staff";

/**
 * Implementasi StaffStore. Hanya dipanggil dari server.
 * - `admin` (kunci service): membuat/menghapus akun login di Supabase Auth.
 * - `profiles`: klien untuk tabel profiles. Dari aplikasi, berikan klien admin yang sedang masuk supaya RLS berlaku
 *   dan audit mencatat pelakunya; skrip seed-admin memberi klien service (pelaku "Sistem").
 */
export function supabaseStaffStore(admin: SupabaseClient, profiles: SupabaseClient = admin): StaffStore {
  return {
    async createAuthUser(email, password) {
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) {
        const duplicate = error?.code === "email_exists" || /already|registered/i.test(error?.message ?? "");
        return { error: duplicate ? "DUPLICATE" : "OTHER" };
      }
      return { id: data.user.id };
    },
    async insertProfile(p) {
      const { error } = await profiles.from("profiles").insert(p);
      if (!error) return {};
      return { error: error.code === "23505" ? "DUPLICATE" : "OTHER" };
    },
    async deleteAuthUser(id) {
      const { error } = await admin.auth.admin.deleteUser(id);
      return !error;
    },
    async setActive(id, active) {
      const { data, error } = await profiles.from("profiles").update({ is_active: active }).eq("id", id).select("id");
      if (error) throw new Error(error.message);
      return (data?.length ?? 0) > 0;
    },
  };
}
