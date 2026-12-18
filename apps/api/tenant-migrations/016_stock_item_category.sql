-- Tenant schema v016 — Add category (MEDICINE | LAB_CONSUMABLE) to stock_items.

ALTER TABLE __SCHEMA__.stock_items
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'MEDICINE';

DO $$
BEGIN
  ALTER TABLE __SCHEMA__.stock_items
    ADD CONSTRAINT stock_items_category_chk CHECK (category IN ('MEDICINE', 'LAB_CONSUMABLE'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS stock_items_category_idx
  ON __SCHEMA__.stock_items (category);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('016_stock_item_category')
ON CONFLICT (version) DO NOTHING;
