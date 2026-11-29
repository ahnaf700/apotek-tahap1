# Laporan Peninjauan T1-3: Kode Stok dan Keamanan

Peninjau independen, baca-saja, mengikuti `docs/PANDUAN-PENINJAU.md`. Tanggal: 29 November 2026. Repo: `apotek-tahap1`, cabang `main`, working tree bersih.

## Ringkasan

Tidak ditemukan jalur kritis bagi kasir, pasien, atau tamu untuk mengubah stok, harga, atau peran tanpa lewat fungsi. Ada 4 temuan sedang dan 9 temuan rendah.

Tidak ada berkas repo, papan tugas, atau unggahan yang diubah. Baris T1-3 di papan tetap `siap`.

## Batas pemeriksaan

- Sandbox tidak punya jaringan, sehingga `npm install` dan `pip install pgserver` gagal. Gerbang `tsc`, `npm test`, `python3 supabase/tests/run.py`, dan `npx next build` **tidak dijalankan**.
- Semua temuan yang menyangkut SQL berstatus `DUGAAN` (dari membaca kode dan tes). Tes database hanya dibaca, tidak dijalankan.
- Yang dijalankan: `normalizePhone`, `formatStock`, dan skema zod dengan Node langsung (zod 4.6.7 tidak terpasang, dipakai build `zod/v4` dari zod 3.25.76); pemindaian riwayat git; beberapa `grep`.

## Temuan sedang

### 1. Kasir bisa mengurangi stok tanpa transaksi penjualan (DUGAAN)

- **Berkas:** `supabase/migrations/0002_stock_functions.sql:93-136`, hak eksekusi `:144`.
- **Pemicu:** kasir memanggil RPC `consume_fefo` langsung dengan JWT-nya, `p_qty` besar, `p_ref_type` dan `p_ref_id` kosong.
- **Dampak:** stok berkurang tanpa catatan penjualan atau pembayaran; hanya ada baris buku besar dengan pelaku dan referensi kosong. Tes sendiri menganggap ini sah (`supabase/tests/fefo.test.sql:62`).
- **Catatan:** perlu ditutup di desain T2-0; POS harus membuat catatan penjualan dalam transaksi yang sama.

### 2. Audit pembuatan dan penonaktifan staf tidak mencatat pelaku (DUGAAN)

- **Berkas:** `0003_security.sql:66-80` (`auth.uid()`), `src/app/admin/staf/actions.ts:16,24`, `src/lib/staff/supabase-store.ts:15-26`, `src/app/admin/audit/page.tsx:42`.
- **Pemicu:** admin membuat atau menonaktifkan akun lewat UI. Itu memakai kunci service yang tidak punya `sub`, sehingga `auth.uid()` bernilai null.
- **Dampak:** halaman Audit menampilkan "Sistem". Admin yang membuat akun admin baru tidak bisa dilacak. Tes hanya mencakup perubahan peran lewat JWT admin (`security.test.sql:98`).

### 3. Pembuatan staf bisa meninggalkan akun yatim (DUGAAN)

- **Berkas:** `supabase-store.ts:20-22` (hasil `deleteUser` tidak diperiksa), `src/lib/staff/create-staff.ts:48-55` (dua langkah tidak atomik).
- **Pemicu:** `createUser` berhasil, `insertProfile` gagal, lalu penghapusan akun gagal atau proses mati.
- **Dampak:** akun yatim tidak bisa masuk dan tidak punya akses data (`src/app/masuk/actions.ts:27-32`, `assert_role` butuh profil). Namun nomor itu selamanya menjawab "Nomor HP sudah terdaftar" (`create-staff.ts:49`), dan `seed-admin` ikut gagal. Tidak ada UI untuk membersihkannya. Ledger Task 9 sudah mengakui adaptor ini belum diuji.

### 4. Tes `@integration` tidak punya pengaman terhadap database asli (TERBUKTI)

- **Bukti:** `grep -n -i "localhost\|127.0.0.1\|supabase\|refuse\|production\|host" src/integration/fefo-concurrency.test.ts` hanya mengenai komentar di baris 2.
- **Berkas:** `src/integration/fefo-concurrency.test.ts:6,27`; `.env.example:6` menaruh `DATABASE_URL` di samping kunci produksi.
- **Dampak:** satu `npm run test:integration` dengan URL Supabase asli menulis obat, buku besar, dan audit yang tidak bisa dihapus. Larangan hanya ada di tulisan `AGENTS.md`.

## Temuan rendah

### 5. Nomor HP dengan format tertentu menghasilkan akun berbeda (TERBUKTI)

`+62 0812-3456-7890` dan `+62 (0)812 3456 7890` menjadi `+62081234567890` (`src/lib/phone.ts:9-14`), berbeda dari `0812…`. Ini melanggar Review Focus #3. Bukti: `node --experimental-strip-types /tmp/probe-phone.mts`. Database juga tidak punya `CHECK` format nomor (`0001_schema.sql:6`).

### 6. Klaim kekekalan buku besar dan audit terlalu luas (DUGAAN)

Komentar `0003_security.sql:55` menyebut "siapa pun, termasuk service\_role dan pemilik". Pemicu baris tidak aktif pada `TRUNCATE`, dan `:15` hanya mencabut hak itu dari `authenticated`. Jalurnya hanya lewat koneksi SQL langsung, bukan PostgREST. Tes hanya mencakup UPDATE dan DELETE (`security.test.sql:107-111`).

### 7. Semua staf (termasuk kasir) bisa membaca seluruh `profiles` dan harga beli (DUGAAN)

`0003_security.sql:25-26` dan `:46-47`. Tes menegaskan ini disengaja (`security.test.sql:64`). Nomor HP pasien akan ikut terbuka di Tahap 3 dan seterusnya, dan kasir melihat `cost_price_per_base`.

### 8. `writeoff_expired` tidak memeriksa batch benar-benar kedaluwarsa (DUGAAN)

`0002_stock_functions.sql:76-78` dan `src/lib/stock/schema.ts:31-34`. Apoteker bisa membuang stok layak jual dengan label "buang kedaluwarsa", sehingga laporan write-off menyesatkan.

### 9. Invarian satuan hanya dijaga di TypeScript (TERBUKTI untuk fungsi, DUGAAN untuk jalur DB)

- Satuan dasar berfaktor 1 dan tepat satu default hanya dijaga `src/lib/medicines/schema.ts:53-60`. `save_medicine` yang dipanggil langsung dan INSERT langsung ke `medicine_units` (RLS `0003:40-43`) lolos.
- Faktor satuan tersimpan masih bisa diedit (`src/app/admin/obat/medicine-form.tsx:92`; hanya nama yang `readOnly`).
- `formatStock(7, [strip×10])` menghasilkan "0 strip", sehingga stok tersembunyi.

### 10. Batas harga beli melebihi kolom database (TERBUKTI sisi TS, DUGAAN sisi DB)

zod mengizinkan sampai 9.999.999.999 (`stock/schema.ts:17`), sedangkan kolom `numeric(12,4)` (`0001_schema.sql:48`) maksimal sekitar 1e8. Dampaknya galat generik "Terjadi kesalahan".

### 11. Pengelolaan admin (DUGAAN)

Tidak ada penjaga admin terakhir selain larangan menonaktifkan diri sendiri (`create-staff.ts:59-69`), tidak ada jalur reaktivasi, dan `setActive` pada ID yang tidak ada diam-diam sukses (`supabase-store.ts:23-26`).

### 12. Kebersihan aplikasi dan repo

- Tidak ada `next.config.*`, jadi tidak ada header keamanan (TERBUKTI).
- `tsconfig.tsbuildinfo` (255 KB) ter-commit (TERBUKTI, `git ls-files`).
- `.gitignore:3-4` hanya mengabaikan `.env` dan `.env.local`.
- Cookie sesi `@supabase/ssr` kemungkinan memakai opsi bawaan tanpa HttpOnly (DUGAAN; library tidak terpasang).
- `signIn` tidak membatasi percobaan sendiri dan bergantung pada Supabase Auth; tidak diuji.

### 13. Kelemahan tes (DUGAAN)

- Tes tanggal memakai helper Jakarta (`fefo.test.sql:8`) tetapi tidak memalsukan jam; tes lain memakai `current_date` (`security.test.sql:22,68`, `save_medicine.test.sql:68`). Bug zona waktu hanya terdeteksi bila tes kebetulan jalan pukul 17:00–24:00 UTC.
- Stub lokal tidak meniru hak eksekusi default fungsi di Supabase (setahu saya), sehingga tes "anon tidak punya hak eksekusi" (`fefo.test.sql:187`) baru bermakna di database asli.

## Tidak ditemukan masalah pada

- **`consume_fefo`:** menjual melebihi stok, menjual batch kedaluwarsa, celah penguncian. Diperiksa: pembacaan baris per baris, penguncian dengan urutan tetap, galat membatalkan seluruh transaksi.
- **Tanggal Asia/Jakarta:** konsisten di `0002:100,153,172` dan `src/app/admin/obat/[id]/page.tsx:45`.
- **Fungsi `security definer`:** semuanya mengunci `search_path` (`public, pg_temp`).
- **Pemeriksaan peran:** semua server action memanggil `requireRole` kecuali `signIn` dan `signOut` yang memang publik; semua halaman punya `requireRole`; `proxy.ts` gagal tertutup; `canAccess` menjadikan `/admin/*` yang tidak terdaftar khusus admin; peran dibaca dari tabel `profiles`, bukan `user_metadata`.
- **Kunci service:** hanya di `src/lib/supabase/admin.ts` (server-only), tidak diimpor berkas `"use client"`, tidak berawalan `NEXT_PUBLIC_`. Pemindaian pola JWT, `sb_secret`, dan URL Postgres pada 20 commit tidak menemukan apa pun (berbasis pola, bukan jaminan).
- **Pencarian obat:** `cleanQuery` dibaca; tidak diuji terhadap PostgREST.
- **Kebocoran nomor terdaftar:** `signIn` hanya satu pesan umum; "sudah terdaftar" hanya sampai ke admin.

## Belum bisa diperiksa (butuh Supabase asli)

- Apakah pendaftaran mandiri dan konfirmasi email benar-benar sudah dimatikan di proyek asli (README langkah 3).
- Apakah pengguna login bisa memanggil `updateUser` untuk mengganti email atau kata sandi sendiri, melewati batas 10 karakter.
- Perilaku `auth.role()` dan `auth.uid()` nyata untuk jalur kunci service.
- Hak `CREATE` di skema `public` untuk `authenticated`.
