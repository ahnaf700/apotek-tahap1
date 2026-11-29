# T2-PEMBELIAN: Pemasok dan penerimaan barang

**Cabang kerja:** `tugas/T2-PEMBELIAN`. **Bergantung pada:** migrasi 0001–0006 (sudah ada). **Migrasi yang dipesan:** `0007_purchasing.sql`.
**Wajib ditinjau agen lain sebelum digabung** (menyentuh stok dan data biaya).

## Mengapa
Saat ini stok masuk satu per satu lewat halaman obat tanpa dokumen sumber. Apotek menerima barang dari pemasok dengan faktur berisi banyak obat.
Kita butuh pencatatan faktur penerimaan: siapa pemasoknya, nomor faktur, dan daftar batch yang masuk, dalam satu langkah yang atomik.

## Berkas yang BOLEH dibuat
`supabase/migrations/0007_purchasing.sql`, `supabase/tests/purchasing.test.sql`, `src/lib/purchasing/**`, `src/app/admin/pembelian/**`, `src/app/admin/pemasok/**`.
**Dilarang mengubah apa pun yang sudah ada**, termasuk migrasi 0001–0006, `receive_stock`/`adjust_stock`/`consume_fefo`, `src/lib/errors.ts`, `src/lib/auth/access.ts`, `src/app/admin/layout.tsx`. Pesan galat modul ini didefinisikan lokal di `src/lib/purchasing/errors.ts`. Menu dan akses diintegrasikan pembangun utama.

## Rancangan data (boleh disempurnakan, jangan dilemahkan)
- `suppliers(id, name unique (tanpa membedakan huruf besar/kecil), phone, address, note, is_active, created_at)`.
- `purchase_receipts(id, supplier_id, invoice_number, received_on date, note, created_by, created_at)` dengan **unik `(supplier_id, invoice_number)`** (mencegah faktur yang sama dimasukkan dua kali).
- `purchase_receipt_items(id, receipt_id, medicine_id, batch_id, batch_number, expiry_date, qty_base int > 0, cost_per_base numeric(12,4) >= 0)`.
- Faktur dan itemnya **kekal**: dilarang UPDATE/DELETE/TRUNCATE (pemicu `forbid_change()` yang sudah ada). Koreksi dilakukan lewat Koreksi stok atau retur (Tahap lain), bukan mengubah faktur.
- RLS aktif di ketiga tabel. Baca dan tulis hanya `admin` dan `pharmacist` (berisi harga beli; kasir tidak boleh). Tamu tanpa hak apa pun. Tidak ada kebijakan tulis langsung: penulisan hanya lewat fungsi.

## Fungsi
```sql
save_supplier(p_id uuid, p_name text, p_phone text, p_address text, p_note text) returns uuid   -- security definer, admin/pharmacist
receive_purchase(p_supplier_id uuid, p_invoice text, p_received_on date, p_note text, p_items jsonb) returns uuid
-- p_items: [{"medicine_id","batch_number","expiry_date","qty_base","cost_per_base"}, ...]
```
`receive_purchase`: `security definer`, `search_path` dikunci, periksa peran sendiri (`admin`/`pharmacist`, kode `FORBIDDEN`). **Satu transaksi:** buat faktur, lalu untuk setiap item panggil `receive_stock(...)` yang sudah ada (jangan menulis ulang logika stok) dan simpan `batch_id` yang dikembalikan pada item. Satu item gagal ⇒ **tidak ada yang tersimpan**.
Kode galat (pesan persis): `FORBIDDEN`, `SUPPLIER_NOT_FOUND`, `DUPLICATE_INVOICE`, `ITEMS_REQUIRED`, `INVALID_QTY`, `INVALID_COST`, `INVALID_DATE`. Galat dari `receive_stock` (mis. `EXPIRY_MISMATCH`, `MEDICINE_NOT_FOUND`) diteruskan apa adanya.
Hak eksekusi: cabut dari `public` dan `anon`; beri `authenticated` dan `service_role`.

## Aplikasi
- `/admin/pemasok`: daftar dan form tambah/ubah (nonaktifkan, tidak dihapus).
- `/admin/pembelian`: daftar faktur terbaru (waktu, pemasok, nomor faktur, jumlah baris, pelaku).
- `/admin/pembelian/baru`: pilih pemasok, nomor faktur, tanggal terima, lalu baris item: obat (cari nama/SKU), nomor batch, kedaluwarsa, jumlah dalam **satuan jual**, harga beli per satuan jual. Konversi ke satuan dasar memakai faktor satuan obat dan `unitCostToBase` yang sudah ada di `src/lib/stock/format.ts`. Antarmuka bahasa Indonesia.
- Server action: `requireRole("admin", "pharmacist")` paling awal; validasi zod di server (jumlah bilangan bulat > 0, batas `qty*faktor ≤ 2.000.000.000`, harga beli ≤ 99.999.999, tanggal `YYYY-MM-DD` sah); klien Supabase atas nama pengguna, **bukan** kunci service.

## Tes wajib (tulis dulu, lihat gagal)
SQL (gaya `supabase/tests/*.test.sql`, jalankan dengan `python3 supabase/tests/run.py`):
faktur dengan 3 item menambah stok 3 batch dan buku besar (`reason = 'receive'`, pelaku benar); **atomisitas:** item ke-3 tidak valid ⇒ stok, buku besar, dan faktur tidak berubah; faktur ganda (pemasok + nomor sama) ditolak; pemasok yang tidak ada; item kosong; jumlah 0/negatif; kasir, pasien, dan tamu ditolak; faktur tidak bisa diubah/dihapus/di-TRUNCATE; kasir tidak membaca faktur; invarian buku besar (stok tiap batch = jumlah pergerakannya) tetap berlaku.
TypeScript: skema validasi (jumlah pecahan, tanggal tidak sah, batas angka) dan konversi satuan jual → satuan dasar.
Tanggal selalu zona Asia/Jakarta (jangan `current_date`).

## Selesai bila
Gerbang di `AGENTS.md` lulus; tidak ada berkas di luar daftar yang berubah; migrasi **tidak** diterapkan ke database asli (itu urusan pemilik); laporan sesuai bagian "Menyerahkan hasil" di `AGENTS.md`.
