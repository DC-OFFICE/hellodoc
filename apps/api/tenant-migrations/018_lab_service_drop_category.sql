-- Tenant schema v018 — Remove category column from lab_services.

ALTER TABLE __SCHEMA__.lab_services
  DROP CONSTRAINT IF EXISTS lab_services_category_chk;

ALTER TABLE __SCHEMA__.lab_services
  DROP COLUMN IF EXISTS category;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('018_lab_service_drop_category')
ON CONFLICT (version) DO NOTHING;
