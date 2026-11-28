import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { homePathFor, isRole, type Role } from "./access";

export type Session = { userId: string; name: string; role: Role };

/** Sesi saat ini beserta peran dari tabel profiles; null bila belum masuk, tanpa profil, atau nonaktif. */
export async function getSession(): Promise<Session | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("name, role, is_active")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!profile || !profile.is_active || !isRole(profile.role)) return null;
  return { userId: auth.user.id, name: profile.name, role: profile.role };
}

/** Pelindung di sisi server (lapis kedua setelah proxy.ts). Dipakai di halaman dan server action. */
export async function requireRole(...allowed: Role[]): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/masuk");
  if (!allowed.includes(session.role)) redirect(homePathFor(session.role));
  return session;
}
