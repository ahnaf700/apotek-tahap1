"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CLASSIFICATIONS, CLASSIFICATION_LABELS, type MedicineInput } from "@/lib/medicines/schema";
import { saveMedicine } from "./actions";

type UnitRow = { unitName: string; factorToBase: string; price: string; isDefault: boolean; saved: boolean };

export type MedicineFormInitial = {
  id?: string;
  skuCode: string;
  name: string;
  activeIngredient: string;
  classification: (typeof CLASSIFICATIONS)[number];
  baseUnit: string;
  description: string;
  units: { unitName: string; factorToBase: number; price: number; isDefault: boolean }[];
};

export function MedicineForm({ initial, lockFactors = false }: { initial?: MedicineFormInitial; lockFactors?: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);
  const [f, setF] = useState({
    skuCode: initial?.skuCode ?? "",
    name: initial?.name ?? "",
    activeIngredient: initial?.activeIngredient ?? "",
    classification: initial?.classification ?? ("free" as (typeof CLASSIFICATIONS)[number]),
    baseUnit: initial?.baseUnit ?? "",
    description: initial?.description ?? "",
  });
  const [units, setUnits] = useState<UnitRow[]>(
    initial?.units.map((u) => ({ unitName: u.unitName, factorToBase: String(u.factorToBase), price: String(u.price), isDefault: u.isDefault, saved: true })) ??
      [{ unitName: "", factorToBase: "1", price: "0", isDefault: true, saved: false }],
  );

  const setUnit = (i: number, patch: Partial<UnitRow>) =>
    setUnits((rows) => rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function submit() {
    setPending(true);
    setError(undefined);
    const input: MedicineInput = {
      id: initial?.id,
      ...f,
      units: units.map((u) => ({
        unitName: u.unitName,
        factorToBase: Number(u.factorToBase),
        price: Number(u.price),
        isDefault: u.isDefault,
      })),
    };
    const result = await saveMedicine(input);
    setPending(false);
    if ("error" in result) return setError(result.error);
    router.push(`/admin/obat/${result.id}`);
    router.refresh();
  }

  return (
    <form action={submit} style={{ display: "grid", gap: ".75rem", maxWidth: "40rem" }}>
      <label>Nama obat<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></label>
      <label>SKU / barcode<input value={f.skuCode} onChange={(e) => setF({ ...f, skuCode: e.target.value })} /></label>
      <label>Zat aktif<input value={f.activeIngredient} onChange={(e) => setF({ ...f, activeIngredient: e.target.value })} /></label>
      <label>Klasifikasi
        <select value={f.classification} onChange={(e) => setF({ ...f, classification: e.target.value as typeof f.classification })}>
          {CLASSIFICATIONS.map((c) => <option key={c} value={c}>{CLASSIFICATION_LABELS[c]}</option>)}
        </select>
      </label>
      <label>Satuan dasar (terkecil, mis. tablet)
        <input value={f.baseUnit} onChange={(e) => setF({ ...f, baseUnit: e.target.value })} required />
      </label>
      <label>Deskripsi<textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>

      <fieldset>
        <legend>Satuan jual (harga sudah termasuk pajak)</legend>
        <p style={{ fontSize: ".85rem", marginTop: 0 }}>
          Contoh: satuan dasar <b>tablet</b> berisi <b>1</b>; satuan <b>strip</b> yang isinya 10 tablet berisi <b>10</b>.
          Satuan dasar selalu berisi 1.
        </p>
        <div className="unit-row unit-head" aria-hidden="true">
          <span>Nama satuan</span>
          <span>Isi (dalam satuan dasar)</span>
          <span>Harga jual (Rp)</span>
          <span>Default</span>
          <span />
        </div>
        {units.map((u, i) => (
          <div key={i} className="unit-row">
            <input aria-label="Nama satuan" placeholder="strip" value={u.unitName} readOnly={u.saved} onChange={(e) => setUnit(i, { unitName: e.target.value })} />
            <input aria-label="Isi dalam satuan dasar" type="number" min={1} step={1} value={u.factorToBase} readOnly={u.saved && lockFactors} onChange={(e) => setUnit(i, { factorToBase: e.target.value })} />
            <input aria-label="Harga" type="number" min={0} step="0.01" value={u.price} onChange={(e) => setUnit(i, { price: e.target.value })} />
            <label className="unit-default"><input type="radio" name="default" checked={u.isDefault} onChange={() => setUnits((rows) => rows.map((r, j) => ({ ...r, isDefault: j === i })))} /> Ya</label>
            {!u.saved && units.length > 1 && <button type="button" onClick={() => setUnits((rows) => rows.filter((_, j) => j !== i))}>Hapus</button>}
          </div>
        ))}
        <button type="button" onClick={() => setUnits((rows) => [...rows, { unitName: "", factorToBase: "1", price: "0", isDefault: false, saved: false }])}>+ Satuan</button>
        <p style={{ fontSize: ".85rem" }}>Satuan yang sudah tersimpan tidak bisa dihapus atau diganti namanya.{lockFactors ? " Isi satuan dan satuan dasar terkunci karena obat ini sudah punya batch." : ""}</p>
      </fieldset>

      {error && <p role="alert" className="login-error">{error}</p>}
      <button type="submit" disabled={pending}>{pending ? "Menyimpan…" : "Simpan"}</button>
    </form>
  );
}
