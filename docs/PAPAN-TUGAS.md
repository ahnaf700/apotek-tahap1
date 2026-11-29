# Papan tugas

Status: `siap` | `dikerjakan | agen | cabang` | `selesai, menunggu tinjauan` | `digabung` | `terblokir: alasan`
Aturan lengkap: `AGENTS.md`. Perbarui baris Anda sendiri saja, lalu commit.

## Tahap 1 (fondasi)

| ID | Tugas | Status | Berkas yang boleh disentuh | Catatan |
|---|---|---|---|---|
| T1-1 | Task 1–9 rencana Tahap 1 | digabung | (selesai) | 155 pemeriksaan DB, 78 tes TS, diterapkan ke database asli (0001–0005) |
| T1-2 | Uji klik-klik di komputer pemilik terhadap database asli (daftar periksa README) | dikerjakan \| pemilik \| - | - | Temuan #1 sudah diperbaiki (judul kolom satuan). Lanjutkan: batch, koreksi, kedaluwarsa, audit |
| T1-3 | Peninjauan kode stok dan keamanan oleh agen independen | digabung | tidak mengubah kode | Laporan: `docs/laporan/T1-3-peninjauan-independen.md`; tanggapan dan perbaikan: `docs/laporan/T1-3-tanggapan.md` |
| T1-4 | Pembersihan data uji sebelum stok sungguhan (hapus tabel + terapkan ulang 0001–0005) | terblokir: setelah T1-2 selesai, perlu konfirmasi pemilik | - | Merusak; hanya dengan persetujuan pemilik |
| T1-6 | Riwayat stok di halaman obat + ringkasan audit satuan yang jelas (temuan uji nyata #2) | selesai, menunggu tinjauan | `src/lib/stock/format.ts`, `src/lib/audit/summary.ts`, `src/app/admin/obat/[id]/page.tsx` | 83 tes lulus, tsc dan build ok. Belum diklik terhadap database asli: periksa bagian "Riwayat stok" di halaman obat |
| T1-7 | Terapkan `0006_review_fixes.sql` ke database asli | terblokir: pemilik harus mengganti file aplikasi dulu, lalu menyetujui | `supabase/migrations/0006*` | Aplikasi lama memakai penulisan langsung ke tabel obat yang dicabut 0006; terapkan setelah file aplikasi diganti |
| T1-5 | Hosting aplikasi web | terblokir: keputusan pemilik (syarat paket gratis untuk usaha) | `README.md`, `.github/` | - |

## Tahap 2 (kasir / POS) dan seterusnya

| ID | Tugas | Status | Berkas yang boleh disentuh | Catatan |
|---|---|---|---|---|
| T2-0 | Tulis rencana Tahap 2 yang dipecah menjadi tugas-tugas independen | siap | `docs/superpowers/plans/` | Tanpa ini agen lain tidak punya tugas yang aman diparalelkan. Keluaran: tugas dengan antarmuka, berkas, dan nomor migrasi yang jelas |
| T2-IMP | Impor produk dan stok awal dari CSV. Spesifikasi: `docs/tugas/T2-IMP.md` | siap | `src/lib/import/**`, `src/app/admin/impor/**`, `docs/contoh/` | Tidak butuh migrasi; tugas independen |
| T2-PEMBELIAN | Pemasok dan penerimaan barang (faktur). Spesifikasi: `docs/tugas/T2-PEMBELIAN.md` | dikerjakan | `supabase/migrations/0007_purchasing.sql`, `supabase/tests/purchasing.test.sql`, `src/lib/purchasing/**`, `src/app/admin/pembelian/**`, `src/app/admin/pemasok/**` | Implementasi di `372b633`; tinjauan baca-saja agen lain tanpa temuan kritis/sedang. Belum selesai: DB test tidak dapat jalan (Python/pgserver tidak tersedia); `tsc`/build type-check gagal karena instalasi Next tidak lengkap. Lanjutkan gerbang di lingkungan dengan dependensi lengkap; jangan terapkan migrasi ke DB asli. |
| T2-0a | **Syarat wajib untuk T2-0 (dari peninjauan #1, #7):** `complete_sale` atomik (FEFO + catatan penjualan + pembayaran) sebagai satu-satunya jalur kasir mengurangi stok; cabut `EXECUTE` `consume_fefo` dari `authenticated`; kasir membaca stok lewat view/fungsi **tanpa harga beli**; jangan buat akun kasir sebelum ini selesai | terblokir: T2-0 | - | - |
| T2-* | (diisi setelah T2-0) | terblokir: T2-0 | - | - |

## Nomor migrasi yang dipesan

| Nomor | Dipesan oleh | Untuk |
|---|---|---|
| 0006 | pembangun utama | perbaikan hasil peninjauan T1-3 (belum diterapkan ke DB asli) |
| 0007 | T2-PEMBELIAN | pemasok dan penerimaan barang |
| 0008 | pembangun utama | penjualan/POS (`complete_sale`) |
