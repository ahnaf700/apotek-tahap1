# Desain Sistem Apotek Hybrid (POS + Website Pasien)

Status: **disetujui pemilik pada 2026-11-28**. Salinan dokumen desain yang semula ada di Claude Docs (akun pemilik),
disimpan di sini agar agen mana pun bisa membacanya. Dasar: `docs/PRD-asli.md` + keputusan percakapan.
Hal yang diputuskan pembangun (bukan di PRD) ditandai **[Keputusan pembangun]**.

## 1. Tujuan dan alasan

Apotek nyata (satu cabang, dipakai harian) membutuhkan satu sistem untuk pembeli di toko, pasien online, dan tebus resep,
dengan satu sumber data stok. Nilai utama: stok akurat per batch, obat kedaluwarsa terpantau, antrean resep berkurang, kasir cepat.

**Ukuran berhasil (dari PRD):** selisih stok fisik vs sistem 0%; transaksi kasir rata-rata di bawah 1 menit;
waktu tunggu tebus resep turun 50%; kerugian obat kedaluwarsa mendekati 0.

## 2. Tujuan, bukan-tujuan, dan hal yang dianggap gagal

**Tujuan:** POS kasir cepat; inventaris batch dengan FEFO; katalog dan cek stok online; tebus resep online dengan verifikasi apoteker;
checkout online dengan pembayaran manual; kasir tetap jalan saat internet putus (Tahap 6).

**Bukan tujuan (Fase 1):** banyak cabang; payment gateway otomatis; integrasi BPJS, e-resep nasional, atau SIPNAP; marketplace;
akuntansi lengkap; program loyalitas; telekonsultasi.

**Dianggap gagal walau fiturnya jalan:** stok bisa minus atau terjual dua kali; foto resep dapat diakses orang yang tidak berhak;
kasir lambat di jam ramai; obat kedaluwarsa terjual.

## 3. Pendekatan

Dipilih: **layanan terkelola sebagai pusat data (Supabase + Next.js), lalu mode offline hanya untuk layar kasir (Tahap 6).**
Ditolak: server sendiri (beban perawatan dan keamanan), dan sistem lokal penuh (sinkronisasi seluruh sistem terlalu rumit).
Spreadsheet sebagai database ditolak (tanpa hak akses per peran, audit kekal, dan aturan data yang dijaga otomatis).

**[Keputusan pembangun] Teknologi:** Next.js + TypeScript; Supabase (PostgreSQL, Auth, Storage). Aturan stok hidup di fungsi database.

## 4. Bagian sistem

1. **Fondasi:** database, login berperan (admin, apoteker, kasir, pasien), audit.
2. **POS kasir:** cari produk (nama, zat aktif, barcode), keranjang, tunai (kembalian), EDC, QRIS statis, struk, nota via WhatsApp.
3. **Inventaris:** batch, FEFO, peringatan kedaluwarsa 30/60/90 hari, penerimaan barang dari supplier, stok opname, retur.
4. **Website pasien:** katalog dan status ketersediaan, akun atau tamu.
5. **Tebus resep:** unggah resep, portal apoteker, status Diterima / Sedang Diracik / Siap Diambil atau Dikirim, halaman `/cek-status`.
6. **Checkout online:** ambil di toko atau kurir lokal (ongkir dihitung manual oleh petugas, dikabarkan lewat WhatsApp sebelum pasien membayar), unggah bukti bayar, verifikasi lunas atau tolak.
7. **Mode offline kasir:** PWA, antrean transaksi lokal, sinkronisasi otomatis.
8. **Laporan dasar:** penjualan harian, stok menipis, hampir kedaluwarsa, penjualan per metode bayar.

## 5. Tahapan

| Tahap | Isi |
|---|---|
| 1 | Fondasi: database, login berperan, inventaris FEFO, audit |
| 2 | POS kasir (online) + penerimaan barang + impor atau templat data produk |
| 3 | Website pasien dan katalog |
| 4 | Tebus resep dan portal apoteker |
| 5 | Checkout online dan verifikasi pembayaran |
| 6 | Mode offline kasir dan sinkronisasi |

## 6. Perubahan dan tambahan terhadap PRD (semua **[Keputusan pembangun]** kecuali disebut lain)

- **`stock_movements`:** setiap stok masuk, keluar, retur, koreksi, dan opname tercatat dengan siapa dan kapan; dasar target selisih 0%.
- **Penahanan stok untuk pesanan online:** stok ditahan (reserved) saat checkout dan dilepas otomatis bila belum bayar dalam 2 jam; pemotongan final saat Konfirmasi Lunas. (Kolom `reserved_qty` sudah ada; belum dipakai.)
- **Transaksi tidak dihapus:** pembatalan/retur dengan alasan, stok kembali ke batch asal, tercatat di audit.
- **Harga beli per batch** untuk laporan laba dan nilai stok. Harga jual sudah termasuk pajak.
- **Satuan:** stok dalam satuan terkecil; satuan jual punya faktor konversi.
- **Obat kedaluwarsa tidak bisa dijual** (tanggal Asia/Jakarta; kedaluwarsa hari ini masih boleh dijual sampai akhir hari).
- **Obat keras dan narkotika/psikotropika:** obat keras hanya dijual dengan resep. Narkotika/psikotropika di Fase 1 hanya ditandai dan wajib resep; pelaporan resmi tidak termasuk (apoteker penanggung jawab memastikan kewajiban regulasinya).
- **Kode pelacakan** 6 karakter acak + pembatasan percobaan di `/cek-status`.
- **Login nomor HP + kata sandi** (tanpa OTP SMS di Fase 1); email opsional; pendaftaran mandiri dimatikan.
- **Notifikasi WhatsApp manual** lewat tautan `wa.me`; tanpa WhatsApp API berbayar di Fase 1.
- **Perangkat kasir:** cetak struk lewat browser (thermal 58/80 mm); pemindai barcode USB.
- **Impor data awal:** templat Excel kosong; bila ada daftar produk, impor dari Excel/CSV.

## 7. Keamanan dan privasi

- Foto resep di penyimpanan privat, tautan bertanda tangan yang cepat kedaluwarsa; unggahan JPG/PNG/PDF maks 5 MB, jenisnya diperiksa.
- Akses data memakai aturan per peran di database; pasien hanya melihat datanya sendiri; tamu hanya lewat kode pelacakan + nomor HP.
- Alokasi FEFO dan pemotongan stok dalam satu transaksi database dengan penguncian baris.
- Catatan audit untuk koreksi stok, pembatalan transaksi, verifikasi pembayaran/resep.
- Cadangan data harian. Data kesehatan tunduk pada UU Pelindungan Data Pribadi; pemilik apotek bertanggung jawab atas kebijakan privasinya.

## 8. Mode offline (Tahap 6)

ID transaksi dibuat di sisi kasir sejak Tahap 2 agar bisa dikirim ulang tanpa duplikat. Saat internet putus, transaksi disimpan lokal dan
dikirim berurutan saat kembali. Bila bentrok dengan pesanan online yang menahan stok sama, **transaksi kasir diutamakan**
(barang sudah diserahkan); pesanan online yang kalah ditandai untuk ditinjau apoteker. Hanya layar kasir yang offline.

## 9. Diserahkan kepada pembangun

Tata letak dan gaya visual; nama tabel/kolom tambahan; detail penguncian; susunan menu; teks pesan WhatsApp. Tetap mengikuti dokumen ini.

## 10. Jawaban pemilik

1. **Satu cabang.** Tidak ada transfer stok antar toko dan laporan per cabang di Fase 1.
2. **Ongkir dihitung manual:** pasien memesan, petugas menghitung ongkir dan mengabari lewat WhatsApp, lalu pasien membayar total.
3. **Belum ada daftar produk:** templat Excel kosong dan fitur impor; data diisi bertahap.
4. **Satu kasir untuk saat ini;** peran kasir tetap dipisah dari admin agar mudah menambah staf.
5. **Biaya:** pemilik ingin sebisa mungkin gratis (Supabase paket Free; cadangan harian tidak otomatis di paket Free; syarat hosting gratis untuk usaha perlu dibaca pemilik).
