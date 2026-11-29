# Product Requirement Document (PRD) – Website Apotek & Hybrid POS (Phase 1 MVP)

---

## 1. Ringkasan Eksekutif (Executive Summary)

* **Nama Produk:** Website Apotek & Hybrid POS System (Phase 1 – MVP)
* **Tujuan Produk:** Menyediakan platform manajemen apotek terpadu yang memfasilitasi transaksi langsung di toko (*walk-in POS*), pesanan daring (*online checkout*), dan tebus resep terverifikasi apoteker dengan sistem inventaris **FEFO (*First Expired, First Out*)** tersentralisasi serta metode **pembayaran manual (Tunai, QRIS Statis, Transfer Bank)**.
* **Pendekatan Bisnis:** **Offline-First Hybrid Approach** — Fokus utama pada efisiensi transaksi kasir toko fisik dan manajemen stok *zero-loss*, didukung kanal digital untuk mengurangi antrean tebus resep.
* **Target Pengguna:**
  1. **Pembeli Offline (Walk-in Customer):** Pembeli yang datang langsung ke apotek untuk membeli obat bebas, alat kesehatan, atau membawa resep fisik.
  2. **Pasien Online (Registered & Guest):** Pengguna yang ingin mengecek ketersediaan obat, mengunggah resep dari rumah, atau melakukan transaksi *self pick-up* / kirim kurir (opsi Login maupun Tanpa Login).
  3. **Kasir / Petugas Ops:** Staf toko yang melayani transaksi tatap muka secara cepat dan memverifikasi bukti pembayaran manual.
  4. **Apoteker:** Pengelola yang memverifikasi resep masuk (online & offline), meracik obat, dan memantau *batch* kedaluwarsa.

---

## 2. Arsitektur Saluran Transaksi (Hybrid Architecture)

```
                               ┌──────────────────────────────────────────┐
                               │   Database Inventaris Stok FEFO Tunggal  │
                               └────────────────────┬─────────────────────┘
                                                    │
                 ┌──────────────────────────────────┴──────────────────────────────────┐
                 ▼                                                                     ▼
     [Kanal Offline / Walk-in]                                              [Kanal Online / Digital]
(Kasir POS Tatap Muka di Apotek)                                     (Website Publik & Tebus Resep)
                 │                                                                     │
                 ├─ Beli Langsung (Obat Bebas)                                         ├─ Guest Checkout (Tanpa Login)
                 ├─ Tebus Resep Fisik di Tempat                                        ├─ Registered Patient (Login Akun)
                 └─ Bayar: Tunai / EDC / QRIS                                          └─ Bayar: Transfer Bank / QRIS Statis
```

---

## 3. Fitur Utama & Kebutuhan Fungsional

### A. Sisi Kasir & Apotek (Offline POS & Management Portal)
1. **Layar Transaksi Kasir Cepat (Walk-in POS)**
   * Pencarian produk kilat berdasarkan nama, zat aktif, atau kode *barcode*.
   * Keranjang belanja instan dengan pemotongan stok otomatis dari *batch* paling dekat kedaluwarsa (FEFO).
   * Opsi pembayaran: **Tunai (Cash)** dengan kalkulator uang kembalian, **EDC Debit/Kredit**, dan **QRIS Statis**.
   * Cetak struk/nota pembelian fisik atau kirim nota digital via WhatsApp.
2. **Dasbor Verifikasi & Racik Resep (Pharmacist Portal)**
   * Antarmuka peninjauan resep berdampingan (*side-by-side view*): foto resep (online) / scan resep (offline) vs pencarian database obat.
   * Form penyusunan item tagihan resep (pilihan obat, dosis, kuantitas, catatan aturan pakai).
   * Status antrean racikan: `Diterima` $\rightarrow$ `Sedang Diracik` $\rightarrow$ `Siap Diambil/Dikirim`.
3. **Manajemen Inventaris & Pelacakan FEFO (`medicine_batches`)**
   * Input stok baru wajib mencantumkan Nomor Batch, Tanggal Kedaluwarsa, dan Kuantitas.
   * Algoritma konsisten memotong stok *batch* terlama lebih dulu, baik dari transaksi kasir offline maupun pesanan online.
   * *Early Warning System* untuk stok mendekati kedaluwarsa ($30 / 60 / 90\text{ hari}$).
4. **Verifikasi Pembayaran Manual Online**
   * Antarmuka peninjauan resi transfer vs nominal tagihan pesanan online.
   * Tombol **[Konfirmasi Lunas]** (memicu otomatis pemotongan stok FEFO & status `Diproses`) atau **[Tolak Resi]**.

### B. Sisi Pasien / Pelanggan (Customer Website)
1. **Opsi Autentikasi Fleksibel (Dual Access)**
   * **Pasien Terdaftar (Registered):** Login via email/phone untuk menyimpan riwayat resep, pesanan, dan alamat.
   * **Pasien Tamu (Guest Checkout):** Transaksi instan tanpa login hanya menginput Nama + Nomor WhatsApp.
2. **Pencarian Katalog & Cek Ketersediaan Stok Real-time**
   * Menampilkan katalog obat bebas & alkes beserta status ketersediaan di toko fisik.
3. **Layanan Tebus Resep Online (Siap Ambil / Kirim)**
   * Form pengunggahan foto resep (JPG, PNG, PDF maks. $5\text{ MB}$).
   * Pelacakan status via Dasbor (User) atau Halaman `/cek-status` menggunakan **Kode Pelacakan + Nomor HP** (Guest).
4. **Opsi Pengambilan & Pembayaran**
   * Pilihan metode: **Ambil Mandiri di Toko (Self Pick-up)** untuk menghindari antrean, atau **Kurir Lokal/Instan**.
   * Pembayaran via Transfer Bank / Scan QRIS Statis dengan pengunggahan bukti bayar.

---

## 4. Persyaratan Non-Fungsional (Non-Functional Requirements)

* **Kecepatan Transaksi Kasir (POS Speed):**
  * Waktu pencarian produk dan penambahan ke keranjang kasir $< 100\text{ ms}$.
  * Proses finalisasi transaksi kasir offline hingga cetak struk $< 5\text{ detik}$.
* **Keandalan & Konsistensi Stok (ACID Compliance):**
  * Penguncian stok (*pessimistic/optimistic locking*) saat kasir offline dan checkout online terjadi bersamaan pada item dari *batch* yang sama untuk mencegah *overselling*.
* **Keamanan Data Pasien & Resep:**
  * Akses halaman pelacakan guest (`/cek-status`) wajib mencocokkan **Kode Pelacakan + Nomor HP**.
  * Berkas resep medis disimpan di penyimpanan privat (*Private Storage*) dengan URL bertanda tangan (*Signed URL*).

---

## 5. Skema Data Update (Phase 1 – Hybrid POS & Dual Access)

```sql
-- 1. Pengguna Internal (Staf) & Pasien Terdaftar
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(120) UNIQUE NULL,
  phone_number VARCHAR(30) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'patient', -- 'patient', 'cashier', 'pharmacist', 'admin'
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Katalog Utama Obat
CREATE TABLE medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku_code VARCHAR(50) UNIQUE NULL,            -- Kode Barcode / SKU
  name VARCHAR(150) NOT NULL,
  active_ingredient VARCHAR(150),
  classification VARCHAR(50) NOT NULL,        -- 'free', 'limited_free', 'hard', 'medical_device'
  unit VARCHAR(30) NOT NULL,                  -- 'strip', 'bottle', 'box'
  price NUMERIC(12, 2) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE
);

-- 3. Pelacakan Batch & FEFO
CREATE TABLE medicine_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medicine_id UUID REFERENCES medicines(id) ON DELETE CASCADE,
  batch_number VARCHAR(50) NOT NULL,
  expiry_date DATE NOT NULL,
  stock_qty INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Unggah & Tebus Resep (Online & Offline)
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code VARCHAR(30) UNIQUE NOT NULL,  -- Contoh: RSP-20261128-8492
  patient_id UUID NULL REFERENCES users(id),   -- NULL jika Guest atau Walk-in tanpa akun
  guest_name VARCHAR(120) NULL,
  guest_phone VARCHAR(30) NULL,
  image_url TEXT NOT NULL,
  notes TEXT NULL,
  status VARCHAR(30) DEFAULT 'pending_verification', -- 'pending_verification', 'approved', 'rejected'
  pharmacist_notes TEXT NULL,
  verified_by UUID NULL REFERENCES users(id),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. Tabel Pesanan Utama & Transaksi Kasir (Hybrid Orders)
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code VARCHAR(30) UNIQUE NOT NULL,  -- Contoh: ORD-20261128-0012
  channel VARCHAR(20) NOT NULL DEFAULT 'online', -- 'online', 'walk_in'
  cashier_id UUID NULL REFERENCES users(id),   -- Diisi jika transaksi kasir offline
  prescription_id UUID NULL REFERENCES prescriptions(id),
  patient_id UUID NULL REFERENCES users(id),   -- NULL jika Guest / Walk-in
  guest_name VARCHAR(120) NULL,
  guest_phone VARCHAR(30) NULL,
  delivery_method VARCHAR(30) NOT NULL DEFAULT 'pickup', -- 'pickup', 'courier'
  shipping_address TEXT NULL,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12, 2) NULL,            -- Nominal uang Tunai yang diterima
  change_amount NUMERIC(12, 2) NULL,          -- Nominal Kembalian Tunai
  order_status VARCHAR(30) DEFAULT 'completed',-- 'pending', 'processing', 'ready_for_pickup', 'completed', 'cancelled'
  payment_method VARCHAR(50) NOT NULL,        -- 'cash', 'edc_debit', 'bank_transfer', 'qris_static'
  payment_proof_url TEXT NULL,                -- Khusus Transfer/QRIS Online
  payment_status VARCHAR(30) DEFAULT 'paid',   -- 'unpaid', 'waiting_verification', 'paid', 'rejected'
  verified_by UUID NULL REFERENCES users(id),  -- Admin/Kasir yang memverifikasi
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. Detail Item Pesanan (Alokasi FEFO)
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) ON DELETE CASCADE,
  medicine_id UUID REFERENCES medicines(id),
  batch_id UUID REFERENCES medicine_batches(id),
  qty INT NOT NULL,
  price_at_purchase NUMERIC(12, 2) NOT NULL
);
```

---

## 6. Diagram Alur Transaksi Hybrid (Offline vs Online)

```
                                   [ALUR TRANSAKSI]
                                          │
                     ┌────────────────────┴────────────────────┐
                     ▼                                         ▼
         [TRANSAKSI OFFLINE / WALK-IN]                [TRANSAKSI ONLINE / WEBSITE]
         (Pembeli Datang ke Apotek)                  (Pembeli Akses via HP / PC)
                     │                                         │
        ┌────────────┴────────────┐               ┌────────────┴────────────┐
        ▼                         ▼               ▼                         ▼
 [Beli Obat Bebas]         [Tebus Resep]   [Mode Pasien User]       [Mode Pasien Guest]
        │                         │        (Login Akun Profil)     (Input Nama + No. WA)
        │                         │               │                         │
        └────────────┬────────────┘               └────────────┬────────────┘
                     │                                         │
                     ▼                                         ▼
         [Kasir Input via POS]                    [Verifikasi Resep / Tagihan]
                     │                                         │
                     ▼                                         ▼
       [Bayar: Tunai / EDC / QRIS]               [Transfer Bank / QRIS Statis & Resi]
                     │                                         │
                     └────────────────────┬────────────────────┘
                                          │
                                          ▼
                         [Sistem Potong Stok Batch FEFO]
                                          │
                                          ▼
                      [Struk Dicetak / Pesanan Diproses]
```

---

## 7. Metrik Keberhasilan MVP (Key Performance Indicators)

1. **Akurasi Stok Tersentralisasi:** $0\%$ selisih antara jumlah obat fisik di toko dan data stok *batch* pada database.
2. **Kecepatan Pelayanan Kasir Offline:** Rata-rata durasi transaksi kasir tatap muka $< 1\text{ menit}$ per pelanggan.
3. **Efisiensi Antrean Resep (Self Pick-up):** Pengurangan waktu tunggu pasien tebus resep di apotek hingga $50\%$ melalui fitur kirim resep online.
4. **Efisiensi Stok Kedaluwarsa (FEFO Zero-Waste):** Penurunan kerugian obat kedaluwarsa hingga $0\%$ akibat otomatisasi sistem FEFO.