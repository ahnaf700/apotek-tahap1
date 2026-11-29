"use client";

import { useState, type FormEvent } from "react";
import { createPurchaseReceipt } from "../actions";
import type { PurchaseInput } from "@/lib/purchasing/schema";

type Supplier = { id: string; name: string };
type Unit = { unit_name: string; factor_to_base: number };
type Medicine = { id: string; name: string; sku_code: string | null; base_unit: string; medicine_units: Unit[] };
type DraftItem = { medicineId: string; unitName: string; unitFactor: number; batchNumber: string; expiryDate: string; qty: string; costPrice: string };

const emptyItem = (): DraftItem => ({ medicineId: "", unitName: "", unitFactor: 1, batchNumber: "", expiryDate: "", qty: "", costPrice: "" });

export function PurchaseForm({ suppliers, medicines, today }: { suppliers: Supplier[]; medicines: Medicine[]; today: string }) {
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [receivedOn, setReceivedOn] = useState(today);
  const [note, setNote] = useState("");
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function patchItem(index: number, patch: Partial<DraftItem>) {
    setItems((previous) => previous.map((item, i) => i === index ? { ...item, ...patch } : item));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const input: PurchaseInput = {
      supplierId, invoiceNumber, receivedOn, note,
      items: items.map((item) => ({
        medicineId: item.medicineId,
        unitName: item.unitName,
        unitFactor: item.unitFactor,
        batchNumber: item.batchNumber,
        expiryDate: item.expiryDate,
        qty: Number(item.qty),
        costPrice: Number(item.costPrice),
      })),
    };
    const result = await createPurchaseReceipt(input);
    setSaving(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    window.location.assign("/admin/pembelian");
  }

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: "1rem", maxWidth: "64rem" }}>
      <label>Pemasok
        <select required value={supplierId} onChange={(event) => setSupplierId(event.target.value)}>
          <option value="">Pilih pemasok</option>
          {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
        </select>
      </label>
      <label>Nomor faktur <input required maxLength={100} value={invoiceNumber} onChange={(event) => setInvoiceNumber(event.target.value)} /></label>
      <label>Tanggal terima <input required type="date" max={today} value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} /></label>
      <label>Catatan <textarea maxLength={2000} value={note} onChange={(event) => setNote(event.target.value)} /></label>
      <h2>Barang dalam faktur</h2>
      {items.map((item, index) => {
        const medicine = medicines.find((candidate) => candidate.id === item.medicineId);
        return (
          <fieldset key={index} style={{ display: "grid", gap: ".65rem", gridTemplateColumns: "repeat(auto-fit, minmax(12rem, 1fr))" }}>
            <legend>Baris {index + 1}</legend>
            <label>Obat
              <select required value={item.medicineId} onChange={(event) => {
                const selected = medicines.find((candidate) => candidate.id === event.target.value);
                const unit = selected?.medicine_units.find((candidate) => candidate.factor_to_base === 1) ?? selected?.medicine_units[0];
                patchItem(index, { medicineId: event.target.value, unitName: unit?.unit_name ?? "", unitFactor: Number(unit?.factor_to_base ?? 1) });
              }}>
                <option value="">Pilih obat</option>
                {medicines.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}{candidate.sku_code ? ` (${candidate.sku_code})` : ""}</option>)}
              </select>
            </label>
            <label>Satuan harga
              <select required value={item.unitName} onChange={(event) => {
                const unit = medicine?.medicine_units.find((candidate) => candidate.unit_name === event.target.value);
                patchItem(index, { unitName: event.target.value, unitFactor: Number(unit?.factor_to_base ?? 1) });
              }}>
                <option value="">Pilih satuan</option>
                {medicine?.medicine_units.map((unit) => <option key={unit.unit_name} value={unit.unit_name}>{unit.unit_name} ({unit.factor_to_base} {medicine.base_unit})</option>)}
              </select>
            </label>
            <label>Jumlah satuan jual <input required type="number" min="1" step="1" value={item.qty} onChange={(event) => patchItem(index, { qty: event.target.value })} /></label>
            <label>Harga beli per satuan jual (Rp) <input required type="number" min="0" max="99999999" step="0.01" value={item.costPrice} onChange={(event) => patchItem(index, { costPrice: event.target.value })} /></label>
            <label>Nomor batch <input required maxLength={50} value={item.batchNumber} onChange={(event) => patchItem(index, { batchNumber: event.target.value })} /></label>
            <label>Kedaluwarsa <input required type="date" min={today} value={item.expiryDate} onChange={(event) => patchItem(index, { expiryDate: event.target.value })} /></label>
            <button type="button" disabled={items.length === 1} onClick={() => setItems((previous) => previous.filter((_, i) => i !== index))}>Hapus baris</button>
          </fieldset>
        );
      })}
      <button type="button" disabled={items.length >= 100} onClick={() => setItems((previous) => [...previous, emptyItem()])}>Tambah baris barang</button>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={saving || suppliers.length === 0 || medicines.length === 0}>{saving ? "Menyimpan…" : "Simpan faktur dan terima stok"}</button>
      {(suppliers.length === 0 || medicines.length === 0) && <p>Tambahkan pemasok dan obat terlebih dahulu sebelum mencatat penerimaan.</p>}
    </form>
  );
}
