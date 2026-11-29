type Row = Record<string, unknown> | null;

const SKIP = new Set(["created_at"]);
const show = (v: unknown) => (v === null || v === undefined ? "kosong" : typeof v === "object" ? JSON.stringify(v) : String(v));
const label = (r: Row) => String(r?.name ?? r?.unit_name ?? r?.id ?? "?");

/** Ringkasan satu baris untuk halaman audit. */
export function summarizeChange(action: string, before: Row, after: Row): string {
  const unit = (after ?? before) && "unit_name" in ((after ?? before) as object) ? (after ?? before) : null;
  if (action === "INSERT" && unit && "price" in unit) {
    return `dibuat: ${unit.unit_name} (isi ${unit.factor_to_base}, harga ${unit.price})`;
  }
  if (action === "INSERT") return `dibuat: ${label(after)}`;
  if (action === "DELETE") return `dihapus: ${label(before)}`;
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  const parts: string[] = [];
  for (const k of keys) {
    if (SKIP.has(k)) continue;
    const a = before?.[k];
    const b = after?.[k];
    if (JSON.stringify(a) !== JSON.stringify(b)) parts.push(`${k}: ${show(a)} → ${show(b)}`);
  }
  const diff = parts.join("; ");
  return unit && diff ? `${unit.unit_name} — ${diff}` : diff;
}
