"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adjustStockAction, receiveStockAction } from "./stok-actions";

export function ReceiveForm({ medicineId, units }: { medicineId: string; units: string[] }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  return (
    <form
      action={async (fd) => {
        setError(undefined);
        setDone(false);
        const r = await receiveStockAction({
          medicineId,
          batchNumber: String(fd.get("batchNumber") ?? ""),
          expiryDate: String(fd.get("expiryDate") ?? ""),
          qty: Number(fd.get("qty")),
          unit: String(fd.get("unit") ?? ""),
          costPrice: Number(fd.get("costPrice")),
        });
        if (r.error) return setError(r.error);
        setDone(true);
        router.refresh();
      }}
      style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "end" }}
    >
      <label>Nomor batch<input name="batchNumber" required /></label>
      <label>Kedaluwarsa<input name="expiryDate" type="date" required /></label>
      <label>Jumlah<input name="qty" type="number" min={1} step={1} required /></label>
      <label>Satuan<select name="unit">{units.map((u) => <option key={u}>{u}</option>)}</select></label>
      <label>Harga beli / satuan<input name="costPrice" type="number" min={0} step="0.01" defaultValue={0} required /></label>
      <button type="submit">Tambah stok</button>
      {error && <p role="alert" className="login-error">{error}</p>}
      {done && <p role="status">Stok ditambahkan.</p>}
    </form>
  );
}

export function AdjustForm({ batches, baseUnit }: { batches: { id: string; label: string }[]; baseUnit: string }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  if (batches.length === 0) return null;

  return (
    <form
      action={async (fd) => {
        setError(undefined);
        setDone(false);
        const r = await adjustStockAction({
          batchId: String(fd.get("batchId") ?? ""),
          delta: Number(fd.get("delta")),
          reason: String(fd.get("reason")) as "adjustment" | "writeoff_expired",
          note: String(fd.get("note") ?? ""),
        });
        if (r.error) return setError(r.error);
        setDone(true);
        router.refresh();
      }}
      style={{ display: "flex", gap: ".5rem", flexWrap: "wrap", alignItems: "end" }}
    >
      <label>Batch<select name="batchId">{batches.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select></label>
      <label>Alasan
        <select name="reason">
          <option value="adjustment">Koreksi stok</option>
          <option value="writeoff_expired">Buang kedaluwarsa (hanya batch yang sudah lewat tanggal)</option>
        </select>
      </label>
      <label>Jumlah ({baseUnit}, negatif = kurangi)<input name="delta" type="number" step={1} required /></label>
      <label>Catatan<input name="note" required /></label>
      <button type="submit">Simpan koreksi</button>
      {error && <p role="alert" className="login-error">{error}</p>}
      {done && <p role="status">Koreksi tersimpan.</p>}
    </form>
  );
}
