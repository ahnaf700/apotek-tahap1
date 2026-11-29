"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createStaffWith, setStaffActiveWith } from "@/lib/staff/create-staff";
import { supabaseStaffStore } from "@/lib/staff/supabase-store";

// Akun login dibuat dengan kunci service; profilnya ditulis atas nama admin yang sedang masuk (RLS + audit).
async function store() {
  return supabaseStaffStore(createAdminClient(), await createClient());
}

export async function createStaff(input: {
  name: string;
  phone: string;
  role: "pharmacist" | "cashier" | "admin";
  password: string;
}): Promise<{ error?: string }> {
  const session = await requireRole("admin");
  const result = await createStaffWith(await store(), session.role, input);
  if (!result.error) revalidatePath("/admin/staf");
  return { error: result.error };
}

/** Akun dinonaktifkan, tidak dihapus: riwayat transaksi dan audit tetap utuh. */
export async function deactivateStaff(userId: string): Promise<void> {
  const session = await requireRole("admin");
  const result = await setStaffActiveWith(await store(), session.role, session.userId, userId, false);
  if (result.error) throw new Error(result.error);
  revalidatePath("/admin/staf");
}

export async function activateStaff(userId: string): Promise<void> {
  const session = await requireRole("admin");
  const result = await setStaffActiveWith(await store(), session.role, session.userId, userId, true);
  if (result.error) throw new Error(result.error);
  revalidatePath("/admin/staf");
}
