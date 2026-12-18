-- Tenant schema v021 — Add reorder_level to stock_items for low stock alerts.

ALTER TABLE __SCHEMA__.stock_items
  ADD COLUMN IF NOT EXISTS reorder_level NUMERIC(14,2) NOT NULL DEFAULT 0;

ALTER TABLE __SCHEMA__.stock_items
  DROP CONSTRAINT IF EXISTS stock_items_reorder_chk;

ALTER TABLE __SCHEMA__.stock_items
  ADD CONSTRAINT stock_items_reorder_chk CHECK (reorder_level >= 0);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('021_stock_reorder_level')
ON CONFLICT (version) DO NOTHING;
