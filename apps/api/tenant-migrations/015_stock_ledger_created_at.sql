-- Tenant schema v015 — Track insertion timestamp on stock_ledger so newest entries always sort first.

ALTER TABLE __SCHEMA__.stock_ledger
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

ALTER TABLE __SCHEMA__.stock_ledger
  ALTER COLUMN created_at SET DEFAULT clock_timestamp();

CREATE INDEX IF NOT EXISTS stock_ledger_created_idx
  ON __SCHEMA__.stock_ledger (created_at DESC, reference_number DESC);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('015_stock_ledger_created_at')
ON CONFLICT (version) DO NOTHING;
