# Papan tugas

Status: `siap` | `dikerjakan | agen | cabang` | `selesai, menunggu tinjauan` | `digabung` | `terblokir: alasan`
Aturan lengkap: `AGENTS.md`. Perbarui baris Anda sendiri saja, lalu commit.

## Tahap 1 (fondasi)

| ID | Tugas | Status | Berkas yang boleh disentuh | Catatan |
|---|---|---|---|---|
| T1-1 | Task 1–9 rencana Tahap 1 | digabung | (selesai) | 155 pemeriksaan DB, 78 tes TS, diterapkan ke database asli (0001–0005) |
| T1-2 | Uji klik-klik di komputer pemilik terhadap database asli (daftar periksa README) | dikerjakan \| pemilik \| - | - | Temuan #1 sudah diperbaiki (judul kolom satuan). Lanjutkan: batch, koreksi, kedaluwarsa, audit |
| T1-3 | Peninjauan kode stok dan keamanan oleh agen independen (hanya membaca, ikuti `docs/PANDUAN-PENINJAU.md`) | siap | tidak mengubah kode | Hasil: laporan temuan |
| T1-4 | Pembersihan data uji sebelum stok sungguhan (hapus tabel + terapkan ulang 0001–0005) | terblokir: setelah T1-2 selesai, perlu konfirmasi pemilik | - | Merusak; hanya dengan persetujuan pemilik |
| T1-6 | Riwayat stok di halaman obat + ringkasan audit satuan yang jelas (temuan uji nyata #2) | selesai, menunggu tinjauan | `src/lib/stock/format.ts`, `src/lib/audit/summary.ts`, `src/app/admin/obat/[id]/page.tsx` | 83 tes lulus, tsc dan build ok. Belum diklik terhadap database asli: periksa bagian "Riwayat stok" di halaman obat |
| T1-5 | Hosting aplikasi web | terblokir: keputusan pemilik (syarat paket gratis untuk usaha) | `README.md`, `.github/` | - |

## Tahap 2 (kasir / POS) dan seterusnya

| ID | Tugas | Status | Berkas yang boleh disentuh | Catatan |
|---|---|---|---|---|
| T2-0 | Tulis rencana Tahap 2 yang dipecah menjadi tugas-tugas independen | siap | `docs/superpowers/plans/` | Tanpa ini agen lain tidak punya tugas yang aman diparalelkan. Keluaran: tugas dengan antarmuka, berkas, dan nomor migrasi yang jelas |
| T2-* | (diisi setelah T2-0) | terblokir: T2-0 | - | - |

## Nomor migrasi yang dipesan

| Nomor | Dipesan oleh | Untuk |
|---|---|---|
| 0006 | (kosong) | |
