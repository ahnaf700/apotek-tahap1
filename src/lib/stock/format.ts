export type UnitDef = { name: string; factor: number };

/** Jumlah dalam satuan dasar -> teks satuan jual, mis. 25 -> "2 strip 5 tablet". */
export function formatStock(qtyBase: number, units: UnitDef[]): string {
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
  return parts.length ? parts.join(" ") : `0 ${sorted[sorted.length - 1].name}`;
}

/** Harga beli per satuan jual -> per satuan dasar (4 desimal, sesuai kolom database). */
export function unitCostToBase(costPerUnit: number, factor: number): number {
  return Math.round((costPerUnit / factor) * 10_000) / 10_000;
}
