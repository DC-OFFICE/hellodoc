-- Tenant schema v032 — Support Platform Lab Service Templates & unlinked template items on lab_services.

ALTER TABLE __SCHEMA__.lab_services
  ADD COLUMN IF NOT EXISTS source_template_id UUID NULL,
  ADD COLUMN IF NOT EXISTS is_customized BOOLEAN NOT NULL DEFAULT FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS lab_services_source_template_uidx
  ON __SCHEMA__.lab_services (source_template_id)
  WHERE source_template_id IS NOT NULL;

ALTER TABLE __SCHEMA__.lab_service_items
  ALTER COLUMN stock_item_id DROP NOT NULL;

ALTER TABLE __SCHEMA__.lab_service_items
  ADD COLUMN IF NOT EXISTS template_item_name TEXT NULL,
  ADD COLUMN IF NOT EXISTS measurement_type TEXT NULL;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('032_lab_service_templates')
ON CONFLICT (version) DO NOTHING;
