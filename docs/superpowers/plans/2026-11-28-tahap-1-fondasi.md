# Rencana Implementasi Tahap 1: Fondasi (Database, Login Berperan, Inventaris FEFO)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fondasi sistem apotek: skema database, login berperan untuk staf, manajemen obat dan batch, alokasi stok FEFO yang aman dari penjualan ganda, audit, dan peringatan kedaluwarsa.

**Architecture:** Semua aturan stok hidup di fungsi PostgreSQL (`consume_fefo`, `receive_stock`, `adjust_stock`) yang memeriksa peran dan mengunci baris batch dalam satu transaksi. Aplikasi Next.js hanya memanggil fungsi itu lewat server action; tabel stok tidak bisa ditulis langsung dari browser. Hak akses diatur dengan RLS per peran.

**Tech Stack:** Next.js (App Router) + TypeScript di Vercel; Supabase (PostgreSQL, Auth); Vitest untuk tes TypeScript; pgTAP untuk tes database; zod untuk validasi.

**Spec:** Dokumen "Desain Sistem Apotek Hybrid (POS + Website Pasien)", disetujui 2026-11-28 (https://claude.ai/artifact/UPftKRKk9sjTkv3PpBXDZx).

## Global Constraints

- Teknologi: Next.js + TypeScript di Vercel; Supabase untuk database PostgreSQL dan login.
- Satu cabang. Peran: `admin`, `pharmacist`, `cashier`, `patient`; peran kasir dipisah dari admin.
- Stok disimpan dalam satuan terkecil; satuan jual punya faktor konversi.
- Alokasi FEFO dan pemotongan stok dalam satu transaksi database dengan penguncian baris.
- Batch lewat tanggal kedaluwarsa tidak bisa dijual. Tanggal dihitung zona waktu Asia/Jakarta.
- Login memakai nomor HP + kata sandi, tanpa OTP SMS; pendaftaran mandiri dimatikan di Tahap 1.
- Setiap pergerakan stok tercatat di `stock_movements`; catatan itu tidak pernah diubah atau dihapus.
- Catatan audit untuk perubahan data obat, harga, dan peran pengguna.
- Antarmuka dan pesan galat dalam bahasa Indonesia; harga jual sudah termasuk pajak.
- Sandbox pengembangan tidak punya Docker. Tes database dijalankan di proyek Supabase pengembangan; tes `@integration` dijalankan di lingkungan yang bisa menjangkau Supabase itu.

## Review Focus

1. Dua transaksi menjual unit terakhir bersamaan: tepat satu berhasil, yang lain gagal tanpa mengubah stok (Task 3).
2. Batch yang kedaluwarsa hari ini masih bisa dijual sampai akhir hari tanggal itu; besok tidak lagi (Task 3, Task 8).
3. Nomor HP ditulis `0812-3456-7890`, `+62 812 3456 7890`, atau `6281234567890`: semuanya satu akun yang sama (Task 1, Task 9).
4. Jumlah 0, negatif, atau pecahan; obat tanpa batch; koreksi stok yang membuat stok di bawah jumlah yang ditahan: galat jelas, stok tidak berubah (Task 3).
5. Obat dinonaktifkan tetapi masih punya stok: tidak bisa dijual, stoknya tetap terlihat di admin (Task 3).

## Di luar Tahap 1

POS kasir, penerimaan barang dari supplier, retur, stok opname, impor Excel, website pasien, resep, checkout online, mode offline. Penahanan stok (`reserved_qty`) disiapkan kolomnya, tetapi belum dipakai.

## Struktur file

| Path | Tanggung jawab |
|---|---|
| `supabase/migrations/0001_schema.sql` | Tabel, batasan, indeks |
| `supabase/migrations/0002_stock_functions.sql` | `receive_stock`, `adjust_stock`, `consume_fefo`, fungsi kedaluwarsa |
| `supabase/migrations/0003_security.sql` | RLS, `app_role()`, pemicu audit |
| `supabase/tests/*.test.sql` | Tes pgTAP |
| `src/lib/phone.ts` | Normalisasi nomor HP |
| `src/lib/auth/access.ts` | `canAccess`, pelindung rute |
| `src/lib/stock/format.ts` | Tampilan stok dalam satuan jual |
| `src/lib/medicines/schema.ts` | Validasi data obat |
| `src/app/masuk`, `src/app/admin/**` | Halaman masuk dan admin |

## Task 1: Kerangka proyek dan normalisasi nomor HP

**Files:**
- Create: `package.json`, `supabase/config.toml` (pendaftaran mandiri dimatikan), `.env.example`, `vitest.config.ts`, `src/lib/phone.ts`
- Test: `src/lib/phone.test.ts`

**Interfaces:**
- Produces: `normalizePhone(input: string): string` mengembalikan format `+62…`; `phoneToAuthEmail(phone: string): string` mengembalikan `<digit>@pengguna.apotek.invalid`. Keduanya melempar `Error('NOMOR_HP_TIDAK_VALID')` bila tidak valid.

- [ ] **Step 1: Buat proyek, `git init`, dan pasang Vitest.** Simpan salinan rencana ini ke `docs/superpowers/plans/2026-11-28-tahap-1-fondasi.md`.
- [ ] **Step 2: Tulis tes yang gagal**

```ts
it.each(["0812-3456-7890", "+62 812 3456 7890", "6281234567890"])("menormalkan %s", (v) => {
  expect(normalizePhone(v)).toBe("+6281234567890");
});
it("menolak nomor pendek dan huruf", () => {
  expect(() => normalizePhone("0812")).toThrow("NOMOR_HP_TIDAK_VALID");
  expect(() => normalizePhone("abc")).toThrow("NOMOR_HP_TIDAK_VALID");
});
it("membuat email login dari nomor", () => {
  expect(phoneToAuthEmail("+6281234567890")).toBe("6281234567890@pengguna.apotek.invalid");
});
```

- [ ] **Step 3: Jalankan `npx vitest run src/lib/phone.test.ts`; harus GAGAL (fungsi belum ada).**
- [ ] **Step 4: Implementasikan `normalizePhone` dan `phoneToAuthEmail` di `src/lib/phone.ts`.** Buang semua selain digit, ubah awalan `0` atau `62` menjadi `+62`, terima panjang 10 sampai 15 digit setelah kode negara.
- [ ] **Step 5: Jalankan tes; harus LULUS. Commit** `feat: kerangka proyek dan normalisasi nomor HP`.

## Task 2: Skema database

**Files:**
- Create: `supabase/migrations/0001_schema.sql`
- Test: `supabase/tests/schema.test.sql`

**Interfaces:**
- Produces tabel `profiles(id uuid pk references auth.users, name, phone_number unique, role)`, `medicines`, `medicine_units`, `medicine_batches`, `stock_movements`, `audit_logs`.

Ketentuan yang harus ada di skema:
- `profiles.role` hanya `admin|pharmacist|cashier|patient`.
- `medicines`: `sku_code` unik (boleh kosong), `classification` hanya `free|limited_free|hard|narcotic_psychotropic|medical_device`, `base_unit` wajib, `is_active` default true. Harga tidak ada di sini.
- `medicine_units(medicine_id, unit_name, factor_to_base int > 0, price numeric(12,2) >= 0, is_default)`; unik `(medicine_id, unit_name)`; tepat satu `is_default` per obat (indeks unik parsial).
- `medicine_batches(medicine_id, batch_number, expiry_date date, stock_qty int >= 0, reserved_qty int >= 0 default 0, cost_price_per_base numeric(12,4))`; unik `(medicine_id, batch_number)`; `reserved_qty <= stock_qty`; indeks `(medicine_id, expiry_date)`.
- `stock_movements(batch_id, medicine_id, delta int <> 0, reason, ref_type, ref_id, note, actor_id, created_at)`; `reason` hanya `receive|sale|return|adjustment|writeoff_expired`.

- [ ] **Step 1: Tulis tes pgTAP yang gagal**: `throws_ok` untuk `stock_qty = -1`, `reserved_qty > stock_qty`, `factor_to_base = 0`, dua satuan default pada satu obat, `batch_number` ganda pada obat yang sama, dan `role = 'owner'`.
- [ ] **Step 2: Jalankan `supabase test db`** (atau lewat proyek pengembangan); harus GAGAL.
- [ ] **Step 3: Tulis migrasi `0001_schema.sql`** sesuai ketentuan di atas.
- [ ] **Step 4: Jalankan tes; harus LULUS. Commit** `feat: skema database tahap 1`.

## Task 3: Fungsi stok FEFO

**Files:**
- Create: `supabase/migrations/0002_stock_functions.sql`
- Test: `supabase/tests/fefo.test.sql`, `src/integration/fefo-concurrency.test.ts` (`@integration`)

**Interfaces:**
- Consumes: tabel Task 2.
- Produces (semua `security definer`, `search_path` dikunci, pelaku = `auth.uid()`; `service_role` diizinkan):
  - `receive_stock(p_medicine_id uuid, p_batch_number text, p_expiry_date date, p_qty int, p_cost_price numeric) returns uuid` (id batch; peran `pharmacist`/`admin`)
  - `adjust_stock(p_batch_id uuid, p_delta int, p_reason text, p_note text) returns void` (`pharmacist`/`admin`)
  - `consume_fefo(p_medicine_id uuid, p_qty int, p_reason text, p_ref_type text, p_ref_id uuid) returns table(batch_id uuid, qty int)` (`cashier`/`pharmacist`/`admin`)
- Kode galat (teks pesan persis): `FORBIDDEN`, `INVALID_QTY`, `MEDICINE_NOT_SELLABLE`, `INSUFFICIENT_STOCK`, `EXPIRY_MISMATCH`, `NOTE_REQUIRED`, `BELOW_RESERVED`.

Aturan: batch layak jual bila `expiry_date >= (now() at time zone 'Asia/Jakarta')::date` dan `stock_qty - reserved_qty > 0`. Urutan: `expiry_date`, lalu `created_at`. Baris dikunci `FOR UPDATE` dengan urutan yang sama. Setiap perubahan stok menulis `stock_movements` dalam transaksi yang sama.

- [ ] **Step 1: Tulis tes pgTAP yang gagal**, masing-masing dengan data batch sendiri:

```sql
-- menjual 15 dengan batch A(exp 2027-01-31, stok 10), B(exp 2027-03-31, stok 10)
select results_eq($$select batch_id, qty from consume_fefo(:med, 15, 'sale', null, null) order by batch_id$$,
  $$values (:batch_a, 10), (:batch_b, 5)$$, 'FEFO memecah ke batch terdekat dulu');
select throws_ok($$select consume_fefo(:med, 21, 'sale', null, null)$$, 'INSUFFICIENT_STOCK');
-- setelah galat: stok A tetap 10, B tetap 10, stock_movements tidak bertambah
select throws_ok($$select consume_fefo(:med, 0, 'sale', null, null)$$, 'INVALID_QTY');
select throws_ok($$select consume_fefo(:med, -3, 'sale', null, null)$$, 'INVALID_QTY');
```

Tes lain yang wajib ada: batch kedaluwarsa kemarin dilewati; batch kedaluwarsa hari ini masih terjual; `reserved_qty` mengurangi stok tersedia; obat `is_active = false` memberi `MEDICINE_NOT_SELLABLE` tetapi `stock_qty` tidak berubah; obat tanpa batch memberi `INSUFFICIENT_STOCK`; `receive_stock` pada batch yang sudah ada dengan tanggal berbeda memberi `EXPIRY_MISMATCH`; `adjust_stock` tanpa catatan memberi `NOTE_REQUIRED`; koreksi di bawah `reserved_qty` memberi `BELOW_RESERVED`; jumlah baris `stock_movements.delta` per batch selalu sama dengan `stock_qty`; peran `patient` memberi `FORBIDDEN`.

- [ ] **Step 2: Jalankan tes pgTAP; harus GAGAL.**
- [ ] **Step 3: Tulis tes konkurensi**: obat dengan stok 1, dua panggilan `consume_fefo(…, 1, …)` dijalankan paralel dengan `Promise.allSettled`; yang diharapkan tepat satu `fulfilled` dan satu galat `INSUFFICIENT_STOCK`, stok akhir 0.
- [ ] **Step 4: Implementasikan ketiga fungsi** di `0002_stock_functions.sql` sesuai aturan di atas.
- [ ] **Step 5: Jalankan pgTAP dan tes `@integration`; harus LULUS. Commit** `feat: fungsi stok FEFO dengan penguncian baris`.

## Task 4: Hak akses (RLS) dan audit

**Files:**
- Create: `supabase/migrations/0003_security.sql`
- Test: `supabase/tests/security.test.sql`

**Interfaces:**
- Produces: `app_role() returns text` (`security definer`, `stable`; peran pengguna saat ini atau `null`); pemicu `audit_row_change()` pada `medicines`, `medicine_units`, `profiles`.

Kebijakan: RLS aktif di semua tabel `public`. `profiles`: baca milik sendiri atau oleh staf; ubah hanya `admin`. `medicines`, `medicine_units`: baca oleh staf; tulis oleh `pharmacist`/`admin`. `medicine_batches`, `stock_movements`: baca oleh staf; tidak ada kebijakan tulis (hanya lewat fungsi Task 3). `audit_logs`: baca hanya `admin`; tidak ada kebijakan tulis; pemicu menulis lewat `security definer`.

- [ ] **Step 1: Tulis tes pgTAP yang gagal**: `anon` tidak bisa `select` tabel mana pun; `patient` tidak bisa membaca `medicine_batches`; `cashier` bisa membaca `medicines` tetapi `insert` ke `medicines` ditolak; `pharmacist` tidak bisa mengubah `profiles.role`; `admin` bisa; mengubah `medicine_units.price` menghasilkan satu baris `audit_logs` berisi nilai lama dan baru serta `actor_id`; `update` dan `delete` pada `audit_logs` ditolak untuk semua peran; semua tabel `public` memiliki `relrowsecurity = true`.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Tulis `0003_security.sql`** sesuai kebijakan di atas.
- [ ] **Step 4: Jalankan tes; harus LULUS. Commit** `feat: RLS per peran dan audit`.

## Task 5: Halaman masuk dan pelindung rute

**Files:**
- Create: `src/lib/auth/access.ts`, `src/middleware.ts`, `src/app/masuk/page.tsx`, `src/app/masuk/actions.ts`
- Test: `src/lib/auth/access.test.ts`

**Interfaces:**
- Consumes: `normalizePhone`, `phoneToAuthEmail` (Task 1); `app_role()` (Task 4).
- Produces: `type Role = 'admin' | 'pharmacist' | 'cashier' | 'patient'`; `canAccess(role: Role | null, pathname: string): boolean`; server action `signIn(formData: FormData): Promise<{ error?: string }>`.

Peta akses: `/admin/staf`, `/admin/audit` untuk `admin`; `/admin/obat`, `/admin/stok` untuk `admin` dan `pharmacist`; `/kasir` untuk `cashier`, `pharmacist`, `admin`; `patient` dan tanpa peran tidak boleh ke semuanya.

- [ ] **Step 1: Tulis tes yang gagal**: `canAccess('cashier', '/admin/obat') === false`; `canAccess('pharmacist', '/admin/obat/123') === true`; `canAccess('pharmacist', '/admin/staf') === false`; `canAccess(null, '/admin') === false`; `canAccess('patient', '/kasir') === false`.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Implementasikan `canAccess`, middleware (arahkan ke `/masuk`), dan halaman masuk.** Galat login selalu satu pesan: "Nomor HP atau kata sandi salah".
- [ ] **Step 4: Jalankan tes; harus LULUS. Verifikasi manual**: masuk sebagai akun uji, lalu buka `/admin/staf` sebagai apoteker; harus diarahkan keluar. **Commit** `feat: login nomor HP dan pelindung rute`.

## Task 6: Manajemen obat

**Files:**
- Create: `src/lib/medicines/schema.ts`, `src/app/admin/obat/page.tsx`, `src/app/admin/obat/[id]/page.tsx`, `src/app/admin/obat/actions.ts`
- Test: `src/lib/medicines/schema.test.ts`

**Interfaces:**
- Produces: `medicineSchema` (zod) dan `type MedicineInput`; server action `saveMedicine(input: MedicineInput): Promise<{ id: string } | { error: string }>`; `setMedicineActive(id: string, active: boolean): Promise<void>`.

- [ ] **Step 1: Tulis tes yang gagal**: harga negatif ditolak; `factor_to_base` 0 atau 1.5 ditolak; dua satuan default ditolak; tanpa satuan default ditolak; nama kosong ditolak; klasifikasi di luar daftar ditolak; satuan dasar harus punya faktor 1.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Implementasikan `medicineSchema`, `saveMedicine`, `setMedicineActive`, dan halaman daftar (pencarian nama, zat aktif, SKU) serta form.** Obat tidak pernah dihapus, hanya dinonaktifkan.
- [ ] **Step 4: Jalankan tes; harus LULUS. Verifikasi manual**: tambah obat dengan dua satuan, ubah harga, lihat satu baris di `audit_logs`. **Commit** `feat: manajemen obat`.

## Task 7: Stok masuk dan koreksi

**Files:**
- Create: `src/lib/stock/format.ts`, `src/app/admin/obat/[id]/stok-actions.ts`
- Modify: `src/app/admin/obat/[id]/page.tsx` (daftar batch urut kedaluwarsa, form stok masuk, form koreksi)
- Test: `src/lib/stock/format.test.ts`

**Interfaces:**
- Consumes: `receive_stock`, `adjust_stock` (Task 3); `MedicineInput` (Task 6).
- Produces: `formatStock(qtyBase: number, units: { name: string; factor: number }[]): string`; `receiveStockAction(input: { medicineId: string; batchNumber: string; expiryDate: string; qty: number; unit: string; costPrice: number }): Promise<{ error?: string }>`; `adjustStockAction(input: { batchId: string; delta: number; reason: 'adjustment' | 'writeoff_expired'; note: string }): Promise<{ error?: string }>`.

- [ ] **Step 1: Tulis tes yang gagal**: `formatStock(25, [{name:'strip',factor:10},{name:'tablet',factor:1}]) === '2 strip 5 tablet'`; `formatStock(30, …) === '3 strip'`; `formatStock(0, …) === '0 tablet'`.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Implementasikan `formatStock` dan kedua server action.** `receiveStockAction` mengubah `qty` dan `costPrice` dari satuan jual ke satuan dasar sebelum memanggil `receive_stock`. Pesan galat fungsi database diterjemahkan ke bahasa Indonesia.
- [ ] **Step 4: Jalankan tes; harus LULUS. Verifikasi manual**: masukkan dua batch, koreksi satu dengan catatan, periksa `stock_movements`. **Commit** `feat: stok masuk dan koreksi`.

## Task 8: Peringatan kedaluwarsa

**Files:**
- Modify: `supabase/migrations/0002_stock_functions.sql` (tambahkan dua fungsi)
- Create: `src/app/admin/stok/kedaluwarsa/page.tsx`
- Test: `supabase/tests/expiry.test.sql`

**Interfaces:**
- Produces: `batches_expiring(p_days int) returns table(batch_id uuid, medicine_id uuid, medicine_name text, batch_number text, expiry_date date, days_left int, stock_qty int)`; `batches_expired() returns` kolom yang sama. Keduanya hanya memuat `stock_qty > 0`.

- [ ] **Step 1: Tulis tes pgTAP yang gagal**: batch kedaluwarsa hari ini muncul di `batches_expiring(30)` dengan `days_left = 0` dan tidak muncul di `batches_expired()`; batch kemarin hanya muncul di `batches_expired()`; batch hari ke-31 tidak muncul di `batches_expiring(30)` tetapi muncul di `batches_expiring(60)`; batch dengan stok 0 tidak muncul.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Implementasikan kedua fungsi dan halaman dengan tab 30, 60, 90 hari dan "Sudah kedaluwarsa".**
- [ ] **Step 4: Jalankan tes; harus LULUS. Commit** `feat: peringatan kedaluwarsa`.

## Task 9: Pengelolaan staf dan halaman audit

**Files:**
- Create: `src/app/admin/staf/page.tsx`, `src/app/admin/staf/actions.ts`, `src/app/admin/audit/page.tsx`, `scripts/seed-admin.ts`
- Test: `src/app/admin/staf/actions.test.ts`

**Interfaces:**
- Consumes: `normalizePhone`, `phoneToAuthEmail` (Task 1).
- Produces: `createStaff(input: { name: string; phone: string; role: 'pharmacist' | 'cashier' | 'admin'; password: string }): Promise<{ error?: string }>` (hanya `admin`, memakai kunci service di server); `deactivateStaff(userId: string): Promise<void>`.

- [ ] **Step 1: Tulis tes yang gagal**: nomor `0812-3456-7890` dan `+6281234567890` memicu `NOMOR_HP_SUDAH_TERDAFTAR` pada pembuatan kedua; kata sandi kurang dari 10 karakter ditolak; peran `patient` ditolak; pemanggil non-admin mendapat `FORBIDDEN`.
- [ ] **Step 2: Jalankan tes; harus GAGAL.**
- [ ] **Step 3: Implementasikan `createStaff`, `deactivateStaff` (akun dinonaktifkan, tidak dihapus), halaman staf, halaman audit hanya-baca, dan `scripts/seed-admin.ts` untuk admin pertama.**
- [ ] **Step 4: Jalankan tes; harus LULUS. Commit** `feat: pengelolaan staf dan audit`.

## Task 10: Rilis ke produksi

**Files:**
- Create: `README.md` (langkah pemasangan dan pemulihan), `.github/workflows/test.yml` bila memakai GitHub

- [ ] **Step 1: Buat proyek Supabase produksi** di wilayah terdekat (Singapura), terapkan tiga migrasi berurutan, jalankan seluruh tes pgTAP terhadap proyek pengembangan terlebih dahulu.
- [ ] **Step 2: Pastikan paket Supabase yang dipakai menyertakan cadangan harian.** Jika tidak, jadwalkan `pg_dump` harian ke penyimpanan terpisah dan uji sekali pemulihannya.
- [ ] **Step 3: Pasang variabel lingkungan di Vercel** (URL dan kunci anon; kunci service hanya di sisi server), jalankan `scripts/seed-admin.ts`.
- [ ] **Step 4: Uji ujung ke ujung di produksi**: masuk sebagai admin, buat apoteker dan kasir, tambah dua obat dengan batch, cek urutan FEFO lewat tes `@integration`, cek peringatan kedaluwarsa dan audit. **Commit** `docs: panduan rilis`.
