-- Tenant schema v020 — Batch-wise stock tracking, expiry dates, FEFO indexes, and legacy stock backfill.

CREATE TABLE IF NOT EXISTS __SCHEMA__.stock_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_item_id UUID NOT NULL REFERENCES __SCHEMA__.stock_items(id),
  grn_item_id UUID NULL REFERENCES __SCHEMA__.grn_items(id) ON DELETE SET NULL,
  batch_number TEXT NOT NULL,
  expiry_date DATE NULL,
  initial_qty NUMERIC(14,2) NOT NULL,
  remaining_qty NUMERIC(14,2) NOT NULL,
  buying_price NUMERIC(14,2) NOT NULL,
  selling_price NUMERIC(14,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT stock_batches_initial_qty_chk CHECK (initial_qty > 0),
  CONSTRAINT stock_batches_remaining_qty_chk CHECK (remaining_qty >= 0),
  CONSTRAINT stock_batches_price_chk CHECK (buying_price >= 0 AND selling_price >= 0)
);

CREATE INDEX IF NOT EXISTS stock_batches_fefo_idx
  ON __SCHEMA__.stock_batches (stock_item_id, expiry_date ASC NULLS LAST, created_at ASC);

CREATE INDEX IF NOT EXISTS stock_batches_expiry_active_idx
  ON __SCHEMA__.stock_batches (expiry_date)
  WHERE remaining_qty > 0;

ALTER TABLE __SCHEMA__.grn_items
  ADD COLUMN IF NOT EXISTS batch_number TEXT NULL,
  ADD COLUMN IF NOT EXISTS expiry_date DATE NULL;

ALTER TABLE __SCHEMA__.stock_ledger
  ADD COLUMN IF NOT EXISTS batch_id UUID NULL REFERENCES __SCHEMA__.stock_batches(id);

CREATE INDEX IF NOT EXISTS stock_ledger_batch_idx
  ON __SCHEMA__.stock_ledger (batch_id)
  WHERE batch_id IS NOT NULL;

ALTER TABLE __SCHEMA__.stock_ledger
  DROP CONSTRAINT IF EXISTS stock_ledger_type_chk;

ALTER TABLE __SCHEMA__.stock_ledger
  ADD CONSTRAINT stock_ledger_type_chk
  CHECK (in_out_type IN ('GRN', 'SELL', 'EXPIRED_WRITEOFF', 'ADJUSTMENT'));

-- Legacy Stock Backfill: create an OPENING batch for existing stock_items with current_stock > 0
INSERT INTO __SCHEMA__.stock_batches (
  id,
  stock_item_id,
  grn_item_id,
  batch_number,
  expiry_date,
  initial_qty,
  remaining_qty,
  buying_price,
  selling_price
)
SELECT
  gen_random_uuid(),
  si.id,
  NULL,
  'OPENING',
  NULL,
  si.current_stock,
  si.current_stock,
  si.buying_price,
  si.selling_price
FROM __SCHEMA__.stock_items si
WHERE si.current_stock > 0
  AND NOT EXISTS (
    SELECT 1
    FROM __SCHEMA__.stock_batches sb
    WHERE sb.stock_item_id = si.id
  );

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('020_stock_batches_expiry')
ON CONFLICT (version) DO NOTHING;
