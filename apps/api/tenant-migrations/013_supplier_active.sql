-- Tenant schema v013 — Add active flag to suppliers for soft deactivate/reactivate.

ALTER TABLE __SCHEMA__.suppliers
  ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('013_supplier_active')
ON CONFLICT (version) DO NOTHING;
