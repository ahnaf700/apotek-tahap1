const INVALID = "NOMOR_HP_TIDAK_VALID";

/** Ubah nomor HP Indonesia ke format +62… . Melempar NOMOR_HP_TIDAK_VALID bila tidak valid. */
export function normalizePhone(input: string): string {
  const raw = input.trim();
  if (!/^[\d\s\-().+]+$/.test(raw)) throw new Error(INVALID);

  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "62" + digits.slice(1);
  if (!digits.startsWith("62")) throw new Error(INVALID);

  const national = digits.length - 2;
  if (national < 9 || national > 13) throw new Error(INVALID);
  return "+" + digits;
}

/** Email sintetis untuk login Supabase; tidak pernah dipakai untuk mengirim surel. */
export function phoneToAuthEmail(phone: string): string {
  return `${normalizePhone(phone).slice(1)}@pengguna.apotek.invalid`;
}
