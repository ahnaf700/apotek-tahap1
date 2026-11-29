export type UnitDef = { name: string; factor: number };

/** Jumlah dalam satuan dasar -> teks satuan jual, mis. 25 -> "2 strip 5 tablet". */
export function formatStock(qtyBase: number, units: UnitDef[], baseUnit?: string): string {
  if (!Number.isInteger(qtyBase) || qtyBase < 0) throw new Error("INVALID_QTY");
  const sorted = [...units].sort((a, b) => b.factor - a.factor);
  if (sorted.length === 0) return String(qtyBase);

  let rest = qtyBase;
  const parts: string[] = [];
  for (const u of sorted) {
    const n = Math.floor(rest / u.factor);
    if (n > 0) {
      parts.push(`${n} ${u.name}`);
      rest -= n * u.factor;
    }
  }
  // Sisa yang tidak habis dibagi satuan mana pun (mis. tidak ada satuan berfaktor 1) tetap harus terlihat.
  if (rest > 0) parts.push(`${rest} ${baseUnit ?? "satuan dasar"}`);
  return parts.length ? parts.join(" ") : `0 ${baseUnit ?? sorted[sorted.length - 1].name}`;
}

/** Harga beli per satuan jual -> per satuan dasar (4 desimal, sesuai kolom database). */
export function unitCostToBase(costPerUnit: number, factor: number): number {
  return Math.round((costPerUnit / factor) * 10_000) / 10_000;
}

const REASON_LABELS: Record<string, string> = {
  receive: "Stok masuk",
  sale: "Penjualan",
  return: "Retur",
  adjustment: "Koreksi",
  writeoff_expired: "Buang kedaluwarsa",
};

export function movementReasonLabel(reason: string): string {
  return REASON_LABELS[reason] ?? reason;
}

/** Perubahan stok bertanda, mis. +1 strip 1 tablet atau −3 tablet. */
export function signedStock(delta: number, units: UnitDef[], baseUnit?: string): string {
  return `${delta < 0 ? "−" : "+"}${formatStock(Math.abs(delta), units, baseUnit)}`;
}
