-- Tenant migration 011: Track doctor consultation fee payouts per date range

CREATE TABLE IF NOT EXISTS __SCHEMA__.doctor_fee_payouts (
  id UUID PRIMARY KEY,
  doctor_id UUID NOT NULL REFERENCES __SCHEMA__.doctors(id),
  period_from DATE NOT NULL,
  period_to DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_by UUID NOT NULL,
  UNIQUE (doctor_id, period_from, period_to)
);
