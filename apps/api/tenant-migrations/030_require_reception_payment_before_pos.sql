-- Tenant schema v030 — Setting to require settled reception payment before POS checkout

ALTER TABLE __SCHEMA__.billing_settings
  ADD COLUMN IF NOT EXISTS require_reception_payment_before_pos BOOLEAN NOT NULL DEFAULT FALSE;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('030_require_reception_payment_before_pos')
ON CONFLICT (version) DO NOTHING;
