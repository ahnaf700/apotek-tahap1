"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createStaffWith, deactivateStaffWith } from "@/lib/staff/create-staff";
import { supabaseStaffStore } from "@/lib/staff/supabase-store";

export async function createStaff(input: {
  name: string;
  phone: string;
  role: "pharmacist" | "cashier" | "admin";
  password: string;
}): Promise<{ error?: string }> {
  const session = await requireRole("admin");
  const result = await createStaffWith(supabaseStaffStore(createAdminClient()), session.role, input);
  if (!result.error) revalidatePath("/admin/staf");
  return { error: result.error };
}

/** Akun dinonaktifkan, tidak dihapus: riwayat transaksi dan audit tetap utuh. */
export async function deactivateStaff(userId: string): Promise<void> {
  const session = await requireRole("admin");
  const result = await deactivateStaffWith(supabaseStaffStore(createAdminClient()), session.role, session.userId, userId);
  if (result.error) throw new Error(result.error);
  revalidatePath("/admin/staf");
}
