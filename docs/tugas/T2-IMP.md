# T2-IMP: Impor produk dan stok awal dari CSV

**Cabang kerja:** `tugas/T2-IMP`. **Bergantung pada:** tidak ada (hanya memakai kode yang sudah ada). **Migrasi database:** tidak ada.

## Mengapa
Pemilik belum punya daftar produk digital. Tanpa impor, ratusan obat harus diketik satu per satu. Pemilik memakai Excel berbahasa Indonesia:
pemisah kolom sering `;`, desimal `,`, ribuan `.`, dan tanggal `DD/MM/YYYY`. Kita hanya menerima **CSV UTF-8** (pemilik menyimpan dari Excel sebagai CSV).

## Berkas yang BOLEH dibuat atau diubah
`src/lib/import/**`, `src/app/admin/impor/**`, `docs/contoh/*.csv`, dan `package.json` + lockfile **hanya** bila menambah satu pustaka CSV (`papaparse`, versi dipin, alasan satu baris di ledger).
**Dilarang menyentuh yang lain**, termasuk `src/app/admin/layout.tsx`, `src/lib/auth/access.ts`, `src/lib/errors.ts`, dan seluruh `supabase/`. Pengintegrasian menu dan akses dikerjakan pembangun utama. Halaman Anda tetap bisa diuji sebagai admin (rute /admin/* yang belum terdaftar khusus admin).

## Kontrak (pakai persis nama ini)
```ts
// src/lib/import/products.ts
import type { MedicineInput } from "@/lib/medicines/schema";
export type ImportBatch = { batchNumber: string; expiryDate: string /* YYYY-MM-DD */; qtyBase: number; costPerBase: number };
export type ImportRow = { line: number; medicine: MedicineInput; batch?: ImportBatch };
export type ImportError = { line: number; message: string };
export function parseProductCsv(text: string): { rows: ImportRow[]; errors: ImportError[] };
export const TEMPLATE_CSV: string; // contoh dengan 3 obat, siap diunduh

// src/app/admin/impor/actions.ts  ("use server")
export type RowResult = { line: number; name: string; status: "dibuat" | "dilewati" | "gagal"; message?: string };
export async function importProducts(csvText: string, mode: "cek" | "jalankan"): Promise<{ results: RowResult[]; parseErrors: ImportError[] }>;
```

## Kolom CSV
Baris pertama = judul. Nama kolom tidak peka huruf besar/kecil, urutan bebas:
`nama`, `sku`, `zat_aktif`, `klasifikasi`, `satuan_dasar`, `harga`, `satuan_2`, `isi_2`, `harga_2`, `satuan_3`, `isi_3`, `harga_3`, `batch`, `kedaluwarsa`, `stok`, `harga_beli`.
- `harga` = harga jual per **satuan dasar** (isi 1). `isi_n` = jumlah satuan dasar dalam satuan n. Satuan dasar otomatis berisi 1 dan menjadi satuan default.
- `stok` dan `harga_beli` per **satuan dasar**. Kolom `batch`, `kedaluwarsa`, `stok` harus diisi bersama atau dikosongkan bersama.
- `klasifikasi`: terima kode (`free`, `limited_free`, `hard`, `narcotic_psychotropic`, `medical_device`) **dan** label Indonesia (lihat `CLASSIFICATION_LABELS` di `src/lib/medicines/schema.ts`, tanpa membedakan huruf besar/kecil, tanpa keterangan dalam kurung).
- Validasi data obat **harus memakai `medicineSchema` yang sudah ada**, bukan aturan salinan.

## Aturan penguraian
- Pemisah otomatis `,` atau `;`; BOM UTF-8; baris baru CRLF/LF; tanda kutip ganda dengan kutip di dalam (`""`); baris kosong dilewati.
- Angka: `10000`, `10.000` (titik ribuan, tepat kelompok 3 digit), `10000,50`, `10.000,50`. Bentuk yang ambigu (mis. `1.5`) **ditolak** dengan pesan jelas, jangan ditebak.
- Tanggal: `DD/MM/YYYY` dan `YYYY-MM-DD`. Tanggal tidak ada (30 Februari) ditolak. Tanggal yang sudah lewat (zona Asia/Jakarta) ditolak.
- Satu baris salah **tidak** menggagalkan baris lain. Setiap galat memuat nomor baris (nomor di berkas, judul = baris 1) dan pesan bahasa Indonesia.
- Nama atau SKU ganda di dalam berkas (tanpa membedakan huruf besar/kecil): baris kedua ditandai galat.
- Batas: 1 MB dan 2000 baris; lebih dari itu ditolak seluruhnya dengan satu pesan.

## Perilaku aksi server
- `requireRole("admin", "pharmacist")` paling awal. Berkas CSV adalah data tak tepercaya.
- `mode: "cek"`: tidak menulis apa pun. Mengembalikan, untuk tiap baris valid, apakah akan `dibuat` atau `dilewati` (obat sudah ada: SKU sama atau nama sama tanpa membedakan huruf besar/kecil).
- `mode: "jalankan"`: per baris, obat baru → `rpc("save_medicine", …)` lalu bila ada batch `rpc("receive_stock", …)`. Pakai klien Supabase atas nama pengguna (`createClient` dari `src/lib/supabase/server`), **bukan** kunci service. Pesan galat database lewat `translateDbError`.
- **Idempoten:** menjalankan berkas yang sama dua kali tidak boleh menggandakan obat maupun stok (baris yang obatnya sudah ada dilewati, termasuk batch-nya).
- Kegagalan satu baris dicatat `gagal` dengan pesan; baris lain tetap diproses.

## Halaman `/admin/impor`
Unggah berkas (dibaca di sisi klien menjadi teks) atau tempel teks; tombol "Periksa" menampilkan tabel hasil dan galat; tombol "Impor" menjalankan baris valid. Tautan unduh templat lewat route handler `src/app/admin/impor/template/route.ts` (GET; periksa peran; `Content-Disposition: attachment`, BOM UTF-8 supaya Excel membaca huruf dengan benar). Antarmuka bahasa Indonesia.

## Tes wajib (tulis dulu, lihat gagal)
Untuk `parseProductCsv`: templat sendiri terurai tanpa galat; pemisah `;` dan `,`; BOM; CRLF; kutip dengan koma/pemisah di dalam; angka `10.000,50` dan `10000`; angka ambigu ditolak; kedua format tanggal; tanggal tidak ada dan tanggal lewat ditolak; klasifikasi kode dan label; satuan_2 tanpa isi_2 ditolak; batch tanpa stok ditolak; duplikat nama/SKU; baris salah tidak menggagalkan baris lain; nomor baris benar; batas ukuran/baris. Sertakan berkas contoh gaya Excel Indonesia di `docs/contoh/`.
Aksi server ditulis dengan pemisahan logika (fungsi murni yang diuji) dan adaptor tipis ke Supabase, seperti `src/lib/staff/create-staff.ts`.

## Selesai bila
Gerbang di `AGENTS.md` lulus; tidak ada berkas di luar daftar yang berubah (`git status`); laporan sesuai bagian "Menyerahkan hasil" di `AGENTS.md`.
