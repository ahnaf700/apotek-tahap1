"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/auth/session";
import { homePathFor } from "@/lib/auth/access";
import { normalizePhone, phoneToAuthEmail } from "@/lib/phone";

const GENERIC_ERROR = "Nomor HP atau kata sandi salah";

export async function signIn(formData: FormData): Promise<{ error?: string }> {
  const phone = String(formData.get("phone") ?? "");
  const password = String(formData.get("password") ?? "");
  if (!password) return { error: GENERIC_ERROR };

  let email: string;
  try {
    email = phoneToAuthEmail(normalizePhone(phone));
  } catch {
    return { error: GENERIC_ERROR };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: GENERIC_ERROR };

  const session = await getSession();
  if (!session) {
    // Akun tanpa profil atau nonaktif tidak boleh masuk.
    await supabase.auth.signOut();
    return { error: GENERIC_ERROR };
  }
  redirect(homePathFor(session.role));
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/masuk");
}
