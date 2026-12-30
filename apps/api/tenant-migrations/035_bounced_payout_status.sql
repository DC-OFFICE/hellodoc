-- Tenant schema v035 — Preserve bounced outgoing cheque payment records instead of deleting them.
-- Adds status ('ACTIVE' | 'BOUNCED') to supplier_payments and doctor_fee_payouts so bounced
-- payments stay visible in history while being excluded from paid/credit balance calculations.

ALTER TABLE __SCHEMA__.supplier_payments
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'supplier_payments_status_chk'
      AND conrelid = '__SCHEMA__.supplier_payments'::regclass
  ) THEN
    ALTER TABLE __SCHEMA__.supplier_payments
      ADD CONSTRAINT supplier_payments_status_chk
      CHECK (status IN ('ACTIVE', 'BOUNCED'));
  END IF;
END $$;

ALTER TABLE __SCHEMA__.doctor_fee_payouts
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'doctor_fee_payouts_status_chk'
      AND conrelid = '__SCHEMA__.doctor_fee_payouts'::regclass
  ) THEN
    ALTER TABLE __SCHEMA__.doctor_fee_payouts
      ADD CONSTRAINT doctor_fee_payouts_status_chk
      CHECK (status IN ('ACTIVE', 'BOUNCED'));
  END IF;
END $$;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('035_bounced_payout_status')
ON CONFLICT (version) DO NOTHING;
