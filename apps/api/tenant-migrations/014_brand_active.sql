-- Tenant schema v014 — Add active flag to stock_brands for soft deactivate/reactivate.

ALTER TABLE __SCHEMA__.stock_brands
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('014_brand_active')
ON CONFLICT (version) DO NOTHING;
