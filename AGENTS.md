# Aturan untuk setiap agen (Claude, Antigravity, atau lainnya)

Proyek: sistem apotek (POS + website pasien). Bahasa antarmuka dan pesan galat: Indonesia.
Sebelum mengerjakan apa pun, baca berurutan: `docs/SERAH-TERIMA.md`, `docs/PAPAN-TUGAS.md`, desain di `docs/superpowers/specs/2026-11-28-desain-sistem-apotek.md` (keputusan yang sudah disetujui pemilik), PRD asli `docs/PRD-asli.md`, lalu rencana tahap yang relevan di `docs/superpowers/plans/`. Percakapan sebelumnya tidak bisa Anda baca; hanya isi repo ini yang menjadi sumber kebenaran.

## Estafet (agen bisa berhenti kapan saja karena kuota habis)

1. **Ambil tugas dari `docs/PAPAN-TUGAS.md`** yang berstatus `siap`. Ubah barisnya menjadi `dikerjakan | <nama agen> | tugas/<id>` dan **commit dulu** sebelum mulai.
2. Kerja di cabang `tugas/<id>` (dari `main`). Commit kecil dan sering, minimal setiap tes baru yang lulus. Yang belum di-commit hilang saat Anda berhenti.
3. **Kalau akan berhenti di tengah tugas:** commit pekerjaan setengah jadi, lalu isi kolom "Catatan" di papan: sampai mana, apa langkah berikutnya, apa yang belum lulus. Agen berikutnya harus bisa melanjutkan hanya dari catatan itu.
4. Selesai: status `selesai, menunggu tinjauan`, lalu commit. **Jangan menilai pekerjaan sendiri.** Tugas yang menyentuh stok, hak akses, atau pembayaran wajib ditinjau agen lain sebelum digabung ke `main`.
5. Keputusan yang mengubah rencana: tambahkan satu baris di `docs/LEDGER-tahap-1.md` (atau berkas ledger tahap itu). Tulis keputusan dan biayanya kalau salah.

## Gerbang sebelum menandai selesai (semua harus lulus, dan baca hasilnya, jangan menebak)

```bash
npx tsc --noEmit
npm test
python3 supabase/tests/run.py      # butuh: pip install pgserver
npx next build                     # dengan 3 variabel dummy, lihat README
```

Tes ditulis lebih dulu dan harus terlihat gagal dulu, baru kodenya.

## Bekerja paralel dengan agen lain

- Setiap agen bekerja di **salinan folder sendiri** (ekstrak zip ke folder terpisah), jangan dua agen di satu folder.
- Tugas paralel hanya **menambah berkas baru** di folder yang disebut spesifikasinya, supaya hasilnya bisa digabung dengan menyalin.
- Spesifikasi tugas ada di `docs/tugas/<ID>.md`. Itu mengikat: kontrak, daftar berkas yang boleh disentuh, dan tes wajib.

## Menyerahkan hasil

Buat `hasil-<ID>.zip` berisi **hanya berkas yang Anda tambah atau ubah** (jalankan `git status`), ditambah `LAPORAN.md` dengan:
1. Versi dasar: hasil `git log --oneline | head -1` saat Anda mulai.
2. Apa yang selesai dan apa yang tidak.
3. Keluaran **nyata** keempat perintah gerbang (salin ringkasannya: jumlah tes lulus). Jangan menulis "lulus" tanpa menjalankannya.
4. Keputusan yang Anda ambil di luar spesifikasi, dan alasannya.
5. Hal yang Anda ragukan atau tidak bisa diuji.
Jangan menerapkan migrasi ke database asli dan jangan menjalankan tes `@integration` terhadapnya.

## Kebiasaan kerja

- **Bug:** cari akar masalahnya dan buktikan dengan tes yang gagal sebelum memperbaiki. Jangan menambal gejala atau mencoba perbaikan acak.
- **Klaim:** jangan menulis "sudah berfungsi/aman" tanpa menjalankan sesuatu dan membaca hasilnya. Tulis apa yang diuji dan apa yang tidak.
- **Peninjau:** ikuti `docs/PANDUAN-PENINJAU.md`. Tugas yang menyentuh stok atau hak akses wajib ditinjau agen lain.

## Titik bentrok yang harus dihormati

- **Migrasi database:** `supabase/migrations/0001`–`0005` sudah diterapkan di database asli dan **tidak boleh diedit**. Perubahan = berkas baru bernomor berikutnya. Nomor **dipesan di papan tugas** sebelum dipakai; dua agen tidak boleh memakai nomor yang sama. Terpakai: 0001–0006. Dipesan: 0007 (T2-PEMBELIAN), 0008 (penjualan/POS, pembangun utama).
- **Agen tidak menerapkan migrasi ke database asli.** Hanya pemilik proyek (atau Claude yang tersambung ke Supabase dan atas persetujuan pemilik).
- **Berkas bersama** (`src/lib/auth/access.ts`, `src/lib/errors.ts`, `src/app/admin/layout.tsx`): ubah secukupnya, hanya menambah, dan ambil `main` terbaru sebelum mengedit.
- Setiap tugas di papan menyebut berkas yang boleh disentuh. Temuan di luar itu: laporkan di catatan, jangan diperbaiki diam-diam.

## Keamanan dan data

- **Jangan menaruh kunci rahasia di repo, percakapan, atau log.** Kunci service dan kata sandi database hanya milik pemilik proyek.
- Kunci publik (`NEXT_PUBLIC_*`) boleh.
- **Jangan menjalankan tes `@integration` atau menulis data uji ke database asli.** Buku besar stok dan audit sengaja tidak bisa dihapus.
- Jangan melemahkan RLS, hak eksekusi, atau pemicu kekekalan demi membuat sesuatu lolos.
