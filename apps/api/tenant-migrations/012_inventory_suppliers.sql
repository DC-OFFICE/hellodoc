-- Tenant schema v012 — Inventory, Suppliers, GRN, Stock Ledger, and POS stock item support.
-- Monetary columns are NUMERIC(14,2) in LKR.

CREATE TABLE IF NOT EXISTS __SCHEMA__.inventory_sequences (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE,
  grn_seq BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT inventory_sequences_singleton CHECK (id)
);

INSERT INTO __SCHEMA__.inventory_sequences (id) VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS __SCHEMA__.suppliers (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  mobile_number TEXT NOT NULL,
  email TEXT NULL,
  physical_address TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.stock_brands (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT stock_brands_name_unique UNIQUE (name)
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.stock_items (
  id UUID PRIMARY KEY,
  brand_id UUID NOT NULL REFERENCES __SCHEMA__.stock_brands(id),
  name TEXT NOT NULL,
  measurement_type TEXT NOT NULL,
  buying_price NUMERIC(14,2) NOT NULL,
  selling_price NUMERIC(14,2) NOT NULL,
  current_stock NUMERIC(14,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NULL,
  CONSTRAINT stock_items_price_chk CHECK (buying_price >= 0 AND selling_price >= 0),
  CONSTRAINT stock_items_stock_chk CHECK (current_stock >= 0)
);

CREATE INDEX IF NOT EXISTS stock_items_brand_idx
  ON __SCHEMA__.stock_items (brand_id);

CREATE TABLE IF NOT EXISTS __SCHEMA__.grns (
  id UUID PRIMARY KEY,
  grn_number TEXT NOT NULL,
  supplier_id UUID NOT NULL REFERENCES __SCHEMA__.suppliers(id),
  total_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT grns_number_unique UNIQUE (grn_number),
  CONSTRAINT grns_total_chk CHECK (total_amount >= 0)
);

CREATE INDEX IF NOT EXISTS grns_supplier_idx
  ON __SCHEMA__.grns (supplier_id, created_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.grn_items (
  id UUID PRIMARY KEY,
  grn_id UUID NOT NULL REFERENCES __SCHEMA__.grns(id) ON DELETE CASCADE,
  stock_item_id UUID NOT NULL REFERENCES __SCHEMA__.stock_items(id),
  quantity NUMERIC(14,2) NOT NULL,
  buying_price NUMERIC(14,2) NOT NULL,
  selling_price NUMERIC(14,2) NOT NULL,
  line_total NUMERIC(14,2) NOT NULL,
  CONSTRAINT grn_items_qty_chk CHECK (quantity > 0),
  CONSTRAINT grn_items_money_chk CHECK (buying_price >= 0 AND selling_price >= 0 AND line_total >= 0)
);

CREATE INDEX IF NOT EXISTS grn_items_grn_idx
  ON __SCHEMA__.grn_items (grn_id);

CREATE INDEX IF NOT EXISTS grn_items_stock_item_idx
  ON __SCHEMA__.grn_items (stock_item_id);

CREATE TABLE IF NOT EXISTS __SCHEMA__.supplier_payments (
  id UUID PRIMARY KEY,
  supplier_id UUID NOT NULL REFERENCES __SCHEMA__.suppliers(id),
  grn_id UUID NULL REFERENCES __SCHEMA__.grns(id),
  amount NUMERIC(14,2) NOT NULL,
  payment_method TEXT NOT NULL,
  reference_no TEXT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT supplier_payments_amount_chk CHECK (amount > 0)
);

CREATE INDEX IF NOT EXISTS supplier_payments_supplier_idx
  ON __SCHEMA__.supplier_payments (supplier_id, paid_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.stock_ledger (
  id UUID PRIMARY KEY,
  stock_item_id UUID NOT NULL REFERENCES __SCHEMA__.stock_items(id),
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  in_out_type TEXT NOT NULL,
  credit_qty NUMERIC(14,2) NOT NULL DEFAULT 0,
  debit_qty NUMERIC(14,2) NOT NULL DEFAULT 0,
  balance_after NUMERIC(14,2) NOT NULL,
  reference_id UUID NOT NULL,
  reference_number TEXT NOT NULL,
  CONSTRAINT stock_ledger_type_chk CHECK (in_out_type IN ('GRN', 'SELL')),
  CONSTRAINT stock_ledger_qty_chk CHECK (credit_qty >= 0 AND debit_qty >= 0 AND balance_after >= 0)
);

CREATE INDEX IF NOT EXISTS stock_ledger_item_date_idx
  ON __SCHEMA__.stock_ledger (stock_item_id, transaction_date DESC);

CREATE INDEX IF NOT EXISTS stock_ledger_type_date_idx
  ON __SCHEMA__.stock_ledger (in_out_type, transaction_date DESC);

ALTER TABLE __SCHEMA__.invoice_items
  ADD COLUMN IF NOT EXISTS item_type TEXT NOT NULL DEFAULT 'SERVICE',
  ADD COLUMN IF NOT EXISTS stock_item_id UUID NULL REFERENCES __SCHEMA__.stock_items(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'invoice_items_type_chk'
      AND conrelid = '__SCHEMA__.invoice_items'::regclass
  ) THEN
    ALTER TABLE __SCHEMA__.invoice_items
      ADD CONSTRAINT invoice_items_type_chk CHECK (item_type IN ('SERVICE', 'STOCK'));
  END IF;
END $$;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('012_inventory_suppliers')
ON CONFLICT (version) DO NOTHING;
