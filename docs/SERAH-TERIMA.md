# Serah-terima Tahap 1

Tanggal: 2026-11-29. Rencana: `docs/superpowers/plans/2026-11-28-tahap-1-fondasi.md`.
Keputusan dan temuan selama pengerjaan: `docs/LEDGER-tahap-1.md` (bahasa Inggris, satu baris per keputusan).

## Sudah selesai dan terbukti

| Bagian | Bukti |
|---|---|
| Skema, fungsi stok FEFO, RLS, audit, kedaluwarsa, save_medicine | 180 pemeriksaan database lokal lulus (`python3 supabase/tests/run.py`) |
| Penguncian baris (penjualan ganda unit terakhir) | 2 tes `@integration`; sudah diuji dengan merusak penguncian dengan sengaja (tes gagal), lalu dipulihkan |
| Logika aplikasi (nomor HP, akses, validasi, satuan, galat, staf, audit) | 108 tes TypeScript lulus; `tsc` bersih; `next build` berhasil |
| **Database asli** (Supabase `rdlzdxdjoukhbpnnqdvi`) | Migrasi 0001–0005 diterapkan; struktur diperiksa (semua tabel RLS, tamu tanpa akses tabel/fungsi, klien tanpa tulis langsung ke batch/buku besar/audit); 40 pemeriksaan perilaku lulus di database asli (FEFO 10/5, batch kedaluwarsa dilewati, pasien/kasir/tamu ditolak, buku besar & audit tidak bisa diubah, audit harga dengan pelaku, tanggal Jakarta). Semua data uji dibatalkan (database kosong). |

## Setelah peninjauan independen (T1-3)

13 temuan dinilai ulang; lihat `docs/laporan/T1-3-tanggapan.md`. Perbaikan ada di migrasi `0006_review_fixes.sql`, **belum diterapkan ke database asli**
(menunggu pemilik mengganti file aplikasi lalu menyetujui). Dua temuan sengaja ditunda ke rencana Tahap 2: kasir mengurangi stok tanpa catatan penjualan (#1) dan kasir melihat harga beli (#7).

## Belum dibuktikan

- Halaman web belum pernah dijalankan terhadap Supabase asli (login, klik-klik form). Hanya bisa dicek bahwa semuanya terbangun dan pengalihan rute untuk tamu bekerja.
- Tes konkurensi belum dijalankan terhadap database asli (hanya terhadap Postgres lokal). Jangan dijalankan di produksi: tes itu meninggalkan data uji yang tidak bisa dihapus (buku besar kekal). Pakai proyek uji terpisah.
- Adaptor pembuat staf ke Supabase Auth (kode galat `email_exists`, `23505`) belum diuji.
- Alur CI GitHub belum pernah berjalan.
- Pembuatan admin pertama, hosting aplikasi, dan cadangan belum dilakukan.

## Temuan penasihat keamanan Supabase (sisa 4, disengaja)

`adjust_stock`, `app_role`, `consume_fefo`, `receive_stock` bisa dipanggil pengguna masuk. Memang demikian: staf harus memanggilnya, dan tiap fungsi memeriksa peran sendiri (terbukti: pasien dan kasir ditolak `FORBIDDEN` di database asli).

## Pemeriksa independen (disarankan)

Di Claude Code dengan plugin superpowers (subagent-driven), atau di percakapan baru: unggah repo ini dan minta pemeriksaan kritis, terutama:
1. `supabase/migrations/0002_stock_functions.sql` (FEFO, penguncian, tanggal Jakarta).
2. `supabase/migrations/0003_security.sql` (RLS, hak eksekusi fungsi, kekekalan buku besar/audit).
3. `src/proxy.ts` dan `src/lib/auth/` (pelindung rute, dua lapis).
4. Pertanyaan: adakah jalur bagi kasir atau pasien untuk mengubah stok, harga, atau peran tanpa lewat fungsi?
