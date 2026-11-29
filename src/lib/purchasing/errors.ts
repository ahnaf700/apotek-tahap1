const PURCHASING_ERRORS: Record<string, string> = {
  FORBIDDEN: "Anda tidak berhak melakukan tindakan ini.",
  SUPPLIER_NOT_FOUND: "Pemasok tidak ditemukan atau sudah nonaktif.",
  DUPLICATE_INVOICE: "Nomor faktur ini sudah pernah diterima dari pemasok tersebut.",
  ITEMS_REQUIRED: "Faktur harus memiliki minimal satu barang.",
  INVALID_QTY: "Jumlah barang harus bilangan bulat lebih dari nol dan tidak melebihi batas.",
  INVALID_COST: "Harga beli tidak sah.",
  INVALID_DATE: "Tanggal atau nomor faktur tidak sah.",
  INVALID_SUPPLIER: "Nama pemasok wajib diisi.",
  MEDICINE_NOT_FOUND: "Obat tidak ditemukan.",
  INVALID_BATCH: "Nomor batch wajib diisi.",
  INVALID_EXPIRY: "Tanggal kedaluwarsa tidak sah.",
  EXPIRY_MISMATCH: "Tanggal kedaluwarsa batch ini berbeda dari penerimaan sebelumnya.",
  UNIT_CHANGED: "Satuan obat berubah. Muat ulang halaman dan coba lagi.",
  SUPPLIER_NAME_EXISTS: "Nama pemasok sudah terdaftar.",
};

export function translatePurchasingError(message: string): string {
  const code = message.match(/\b[A-Z][A-Z_]+\b/)?.[0];
  return (code && PURCHASING_ERRORS[code]) || "Terjadi kesalahan saat menyimpan data pembelian.";
}
