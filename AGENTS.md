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

## Kebiasaan kerja

- **Bug:** cari akar masalahnya dan buktikan dengan tes yang gagal sebelum memperbaiki. Jangan menambal gejala atau mencoba perbaikan acak.
- **Klaim:** jangan menulis "sudah berfungsi/aman" tanpa menjalankan sesuatu dan membaca hasilnya. Tulis apa yang diuji dan apa yang tidak.
- **Peninjau:** ikuti `docs/PANDUAN-PENINJAU.md`. Tugas yang menyentuh stok atau hak akses wajib ditinjau agen lain.

## Titik bentrok yang harus dihormati

- **Migrasi database:** `supabase/migrations/0001`–`0005` sudah diterapkan di database asli dan **tidak boleh diedit**. Perubahan = berkas baru bernomor berikutnya. Nomor **dipesan di papan tugas** sebelum dipakai; dua agen tidak boleh memakai nomor yang sama.
- **Agen tidak menerapkan migrasi ke database asli.** Hanya pemilik proyek (atau Claude yang tersambung ke Supabase dan atas persetujuan pemilik).
- **Berkas bersama** (`src/lib/auth/access.ts`, `src/lib/errors.ts`, `src/app/admin/layout.tsx`): ubah secukupnya, hanya menambah, dan ambil `main` terbaru sebelum mengedit.
- Setiap tugas di papan menyebut berkas yang boleh disentuh. Temuan di luar itu: laporkan di catatan, jangan diperbaiki diam-diam.

## Keamanan dan data

- **Jangan menaruh kunci rahasia di repo, percakapan, atau log.** Kunci service dan kata sandi database hanya milik pemilik proyek.
- Kunci publik (`NEXT_PUBLIC_*`) boleh.
- **Jangan menjalankan tes `@integration` atau menulis data uji ke database asli.** Buku besar stok dan audit sengaja tidak bisa dihapus.
- Jangan melemahkan RLS, hak eksekusi, atau pemicu kekekalan demi membuat sesuatu lolos.
