# Panduan peninjau independen

Untuk agen yang meninjau pekerjaan agen lain. Tugas Anda mencari celah, bukan memperbaikinya.
**Jangan mengubah kode atau database, dan jangan menjalankan tes `@integration` terhadap Supabase.** Hanya baca dan laporkan.

Baca dulu: `docs/SERAH-TERIMA.md`, rencana tahap terkait di `docs/superpowers/plans/`, `README.md`.
Ini sistem apotek nyata (stok per batch, FEFO, data kesehatan). Kesalahan di stok atau hak akses berakibat nyata.

## Periksa terutama

1. `supabase/migrations/0002_stock_functions.sql`: adakah cara menjual lebih dari stok, menjual batch kedaluwarsa, melewati penguncian, atau membuat stok dan buku besar tidak cocok? Apakah tanggal Asia/Jakarta benar di semua jalur?
2. `supabase/migrations/0003_security.sql` dan `0005`: adakah jalur bagi kasir, pasien, atau tamu untuk membaca atau mengubah stok, harga, peran, atau audit tanpa lewat fungsi? Periksa hak eksekusi fungsi, kebijakan RLS, dan celah `security definer` (`search_path`, penyalahgunaan `app_role()`).
3. `src/proxy.ts`, `src/lib/auth/`, dan semua `src/app/**/actions.ts`: adakah aksi tanpa pemeriksaan peran? Adakah jalur melewati `requireRole`?
4. `src/lib/staff/`: bisakah pembuatan akun menghasilkan akun yatim, peran yang tidak sah, atau membocorkan nomor yang terdaftar?
5. Bisakah `SUPABASE_SERVICE_ROLE_KEY` sampai ke browser?

## Boleh dijalankan

`npm install`, `npm test`, `npx tsc --noEmit`, `python3 supabase/tests/run.py` (butuh `pip install pgserver`).

## Format laporan

Daftar temuan. Setiap temuan: tingkat (kritis/sedang/rendah), berkas dan baris, langkah memicunya, dampak.
**Tandai setiap temuan sebagai `TERBUKTI` (Anda menjalankan sesuatu dan melihat hasilnya, sertakan perintahnya) atau `DUGAAN` (dari membaca kode).**
Jangan menyatakan sesuatu "aman" bila Anda tidak mengujinya; tulis "tidak ditemukan masalah pada X, yang diperiksa: Y".
