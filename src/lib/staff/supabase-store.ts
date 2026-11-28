import type { SupabaseClient } from "@supabase/supabase-js";
import type { StaffStore } from "./create-staff";

/** Implementasi StaffStore di atas klien service Supabase. Hanya dipanggil dari server. */
export function supabaseStaffStore(admin: SupabaseClient): StaffStore {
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
      const { error } = await admin.from("profiles").insert(p);
      if (!error) return {};
      return { error: error.code === "23505" ? "DUPLICATE" : "OTHER" };
    },
    async deleteAuthUser(id) {
      await admin.auth.admin.deleteUser(id);
    },
    async setActive(id, active) {
      const { error } = await admin.from("profiles").update({ is_active: active }).eq("id", id);
      if (error) throw new Error(error.message);
    },
  };
}
