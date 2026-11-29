import type { Role } from "../auth/access";
import { normalizePhone, phoneToAuthEmail } from "../phone";

/** Penyimpanan yang dibutuhkan; implementasi Supabase ada di src/lib/staff/supabase-store.ts. */
export interface StaffStore {
  createAuthUser(email: string, password: string): Promise<{ id: string } | { error: "DUPLICATE" | "OTHER" }>;
  insertProfile(p: { id: string; name: string; phone_number: string; role: string }): Promise<{ error?: "DUPLICATE" | "OTHER" }>;
  /** true bila akun login berhasil dihapus. */
  deleteAuthUser(id: string): Promise<boolean>;
  /** true bila profil ditemukan dan diubah. */
  setActive(id: string, active: boolean): Promise<boolean>;
}

export type StaffResult = { error?: string; code?: string };

const MESSAGES: Record<string, string> = {
  FORBIDDEN: "Anda tidak berhak melakukan tindakan ini.",
  NOMOR_HP_SUDAH_TERDAFTAR: "Nomor HP sudah terdaftar.",
  NOMOR_HP_TIDAK_VALID: "Nomor HP tidak valid.",
  KATA_SANDI_PENDEK: "Kata sandi minimal 10 karakter.",
  PERAN_TIDAK_VALID: "Peran tidak valid.",
  NAMA_WAJIB: "Nama wajib diisi.",
  TIDAK_BISA_NONAKTIFKAN_DIRI: "Anda tidak bisa menonaktifkan akun Anda sendiri.",
  STAF_TIDAK_DITEMUKAN: "Staf tidak ditemukan.",
  SERVER: "Terjadi kesalahan. Coba lagi atau hubungi admin.",
};
const fail = (code: keyof typeof MESSAGES): StaffResult => ({ code, error: MESSAGES[code] });

const STAFF_ROLES = ["pharmacist", "cashier", "admin"];

export async function createStaffWith(
  store: StaffStore,
  actor: Role | null,
  input: { name: string; phone: string; role: "pharmacist" | "cashier" | "admin"; password: string },
): Promise<StaffResult> {
  if (actor !== "admin") return fail("FORBIDDEN");
  if (!STAFF_ROLES.includes(input.role)) return fail("PERAN_TIDAK_VALID");
  const name = input.name.trim();
  if (!name) return fail("NAMA_WAJIB");

  let phone: string;
  let email: string;
  try {
    phone = normalizePhone(input.phone);
    email = phoneToAuthEmail(phone);
  } catch {
    return fail("NOMOR_HP_TIDAK_VALID");
  }
  if (input.password.length < 10) return fail("KATA_SANDI_PENDEK");

  const created = await store.createAuthUser(email, input.password);
  if ("error" in created) return created.error === "DUPLICATE" ? fail("NOMOR_HP_SUDAH_TERDAFTAR") : fail("SERVER");

  const profile = await store.insertProfile({ id: created.id, name, phone_number: phone, role: input.role });
  if (profile.error) {
    const cleaned = await store.deleteAuthUser(created.id); // jangan tinggalkan akun login tanpa profil
    if (!cleaned) {
      return {
        code: "AKUN_YATIM",
        error:
          `Akun login ${email} sudah terbuat tetapi profilnya gagal disimpan, dan akun itu gagal dibersihkan. ` +
          "Hapus akun itu di dashboard Supabase (Authentication → Users) sebelum mencoba lagi.",
      };
    }
    return profile.error === "DUPLICATE" ? fail("NOMOR_HP_SUDAH_TERDAFTAR") : fail("SERVER");
  }
  return {};
}

/** Menonaktifkan atau mengaktifkan kembali staf. Akun tidak dihapus: riwayat dan audit tetap utuh. */
export async function setStaffActiveWith(
  store: StaffStore,
  actor: Role | null,
  actorId: string,
  targetId: string,
  active: boolean,
): Promise<StaffResult> {
  if (actor !== "admin") return fail("FORBIDDEN");
  // Admin yang sedang masuk tidak bisa menonaktifkan dirinya, jadi selalu tersisa minimal satu admin aktif.
  if (!active && actorId === targetId) return fail("TIDAK_BISA_NONAKTIFKAN_DIRI");
  const found = await store.setActive(targetId, active);
  return found ? {} : fail("STAF_TIDAK_DITEMUKAN");
}

export const deactivateStaffWith = (store: StaffStore, actor: Role | null, actorId: string, targetId: string) =>
  setStaffActiveWith(store, actor, actorId, targetId, false);
