-- Tenant schema v031 — Supplier Cash Book split payment batching, notes, and GRN payment index

ALTER TABLE __SCHEMA__.supplier_payments
  ADD COLUMN IF NOT EXISTS payment_batch_id UUID NULL,
  ADD COLUMN IF NOT EXISTS notes TEXT NULL;

CREATE INDEX IF NOT EXISTS supplier_payments_grn_idx
  ON __SCHEMA__.supplier_payments (grn_id)
  WHERE grn_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS supplier_payments_paid_at_idx
  ON __SCHEMA__.supplier_payments (paid_at DESC);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('031_supplier_cashbook')
ON CONFLICT (version) DO NOTHING;
