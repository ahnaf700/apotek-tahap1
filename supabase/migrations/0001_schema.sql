-- Tahap 1: skema inti. Stok disimpan dalam satuan terkecil (base_unit).

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name varchar(120) not null,
  phone_number text not null unique,        -- format +62..., lihat src/lib/phone.ts
  email text null,
  role text not null default 'patient',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint role_valid check (role in ('admin', 'pharmacist', 'cashier', 'patient'))
);

create table medicines (
  id uuid primary key default gen_random_uuid(),
  sku_code varchar(50) unique null,         -- kode barcode / SKU
  name varchar(150) not null,
  active_ingredient varchar(150),
  classification text not null,
  base_unit varchar(30) not null,           -- satuan terkecil, mis. tablet
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint classification_valid check (
    classification in ('free', 'limited_free', 'hard', 'narcotic_psychotropic', 'medical_device'))
);

create table medicine_units (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references medicines (id),
  unit_name varchar(30) not null,
  factor_to_base int not null,
  price numeric(12, 2) not null,            -- harga jual per satuan ini, sudah termasuk pajak
  is_default boolean not null default false,
  constraint factor_positive check (factor_to_base > 0),
  constraint price_nonneg check (price >= 0),
  constraint unit_name_unique unique (medicine_id, unit_name)
);
create unique index one_default_unit on medicine_units (medicine_id) where is_default;

create table medicine_batches (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references medicines (id),
  batch_number varchar(50) not null,
  expiry_date date not null,                -- hari terakhir batch masih boleh dijual
  stock_qty int not null default 0,         -- dalam satuan dasar
  reserved_qty int not null default 0,      -- disiapkan untuk pesanan online (Tahap 5)
  cost_price_per_base numeric(12, 4),
  created_at timestamptz not null default now(),
  constraint stock_qty_nonneg check (stock_qty >= 0),
  constraint reserved_nonneg check (reserved_qty >= 0),
  constraint reserved_within_stock check (reserved_qty <= stock_qty),
  constraint batch_unique unique (medicine_id, batch_number)
);
create index medicine_batches_fefo_idx on medicine_batches (medicine_id, expiry_date);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references medicine_batches (id),
  medicine_id uuid not null references medicines (id),
  delta int not null,                       -- satuan dasar; negatif = keluar
  reason text not null,
  ref_type text,
  ref_id uuid,
  note text,
  actor_id uuid references profiles (id),
  created_at timestamptz not null default now(),
  constraint delta_nonzero check (delta <> 0),
  constraint reason_valid check (reason in ('receive', 'sale', 'return', 'adjustment', 'writeoff_expired'))
);
create index stock_movements_batch_idx on stock_movements (batch_id);
create index stock_movements_medicine_idx on stock_movements (medicine_id, created_at);

create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid,
  action text not null,                     -- INSERT | UPDATE | DELETE
  entity_type text not null,
  entity_id uuid,
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on audit_logs (entity_type, entity_id, created_at);
