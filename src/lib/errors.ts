// Kode galat dari fungsi database (supabase/migrations) -> pesan untuk pengguna.
const BY_CODE: ReadonlyArray<readonly [string, string]> = [
  ["INSUFFICIENT_STOCK", "Stok tidak cukup."],
  ["MEDICINE_NOT_SELLABLE", "Obat tidak aktif atau tidak ditemukan."],
  ["MEDICINE_NOT_FOUND", "Obat tidak ditemukan."],
  ["BATCH_NOT_FOUND", "Batch tidak ditemukan."],
  ["EXPIRY_MISMATCH", "Tanggal kedaluwarsa berbeda dari batch yang sudah ada dengan nomor yang sama."],
  ["BELOW_RESERVED", "Stok tidak boleh di bawah jumlah yang sedang ditahan atau di bawah 0."],
  ["NOTE_REQUIRED", "Catatan wajib diisi."],
  ["INVALID_QTY", "Jumlah harus bilangan bulat lebih dari 0 (untuk penghapusan kedaluwarsa, bilangan negatif)."],
  ["INVALID_REASON", "Alasan tidak valid."],
  ["INVALID_BATCH", "Nomor batch wajib diisi."],
  ["INVALID_EXPIRY", "Tanggal kedaluwarsa wajib diisi."],
  ["INVALID_DAYS", "Jumlah hari tidak valid."],
  ["BATCH_NOT_EXPIRED", "Batch belum kedaluwarsa. Pakai alasan Koreksi stok untuk mengurangi stok batch yang masih layak jual."],
  ["BASE_UNIT_REQUIRED", "Satuan dasar harus ada di daftar satuan dengan isi 1."],
  ["UNIT_FACTOR_LOCKED", "Isi satuan tidak bisa diubah setelah obat memiliki batch."],
  ["phone_format", "Format nomor HP tidak valid."],
  ["FORBIDDEN", "Anda tidak berhak melakukan tindakan ini."],
  ["BASE_UNIT_LOCKED", "Satuan dasar tidak bisa diganti setelah obat memiliki batch."],
  ["DEFAULT_UNIT_REQUIRED", "Harus ada tepat satu satuan default."],
  ["UNITS_REQUIRED", "Minimal satu satuan."],
  ["IMMUTABLE", "Catatan ini tidak boleh diubah atau dihapus."],
  ["medicines_sku_code_key", "SKU sudah dipakai obat lain."],
  ["unit_name_unique", "Nama satuan tidak boleh ganda."],
];

export const GENERIC_ERROR = "Terjadi kesalahan. Coba lagi atau hubungi admin.";

/** Pesan galat teknis dari Postgres/Supabase menjadi kalimat bahasa Indonesia tanpa detail internal. */
export function translateDbError(message: string | undefined | null): string {
  const text = message ?? "";
  for (const [code, label] of BY_CODE) {
    if (text.includes(code)) return label;
  }
  return GENERIC_ERROR;
}
