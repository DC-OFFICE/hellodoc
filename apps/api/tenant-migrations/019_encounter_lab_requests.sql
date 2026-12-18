-- Tenant schema v019 — Doctor consultation lab test requests linked to encounters and appointments.

CREATE TABLE IF NOT EXISTS __SCHEMA__.encounter_lab_requests (
  id UUID PRIMARY KEY,
  encounter_id UUID NOT NULL REFERENCES __SCHEMA__.clinical_encounters(id) ON DELETE CASCADE,
  appointment_id UUID NOT NULL REFERENCES __SCHEMA__.appointments(id),
  patient_id UUID NOT NULL REFERENCES __SCHEMA__.patients(id),
  lab_service_id UUID NOT NULL REFERENCES __SCHEMA__.lab_services(id),
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT encounter_lab_requests_unique UNIQUE (encounter_id, lab_service_id)
);

CREATE INDEX IF NOT EXISTS encounter_lab_requests_appt_idx
  ON __SCHEMA__.encounter_lab_requests (appointment_id);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('019_encounter_lab_requests')
ON CONFLICT (version) DO NOTHING;
