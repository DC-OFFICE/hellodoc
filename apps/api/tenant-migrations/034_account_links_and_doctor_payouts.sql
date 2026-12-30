-- Tenant schema v034 — Link payment tables to finance_accounts and upgrade doctor_fee_payouts
-- for partial payouts, payment method, bank/cash account, reference number, and notes.

ALTER TABLE __SCHEMA__.payments
  ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);

CREATE INDEX IF NOT EXISTS payments_account_idx
  ON __SCHEMA__.payments (account_id)
  WHERE account_id IS NOT NULL;

ALTER TABLE __SCHEMA__.payment_refunds
  ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);

CREATE INDEX IF NOT EXISTS payment_refunds_account_idx
  ON __SCHEMA__.payment_refunds (account_id)
  WHERE account_id IS NOT NULL;

ALTER TABLE __SCHEMA__.supplier_payments
  ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);

CREATE INDEX IF NOT EXISTS supplier_payments_account_idx
  ON __SCHEMA__.supplier_payments (account_id)
  WHERE account_id IS NOT NULL;

ALTER TABLE __SCHEMA__.lab_expenses
  ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);

CREATE INDEX IF NOT EXISTS lab_expenses_account_idx
  ON __SCHEMA__.lab_expenses (account_id)
  WHERE account_id IS NOT NULL;

-- Drop UNIQUE (doctor_id, period_from, period_to) so doctors can receive partial payouts.
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
    FROM pg_constraint c
    WHERE c.conrelid = '__SCHEMA__.doctor_fee_payouts'::regclass
      AND c.contype = 'u'
  LOOP
    EXECUTE format('ALTER TABLE __SCHEMA__.doctor_fee_payouts DROP CONSTRAINT IF EXISTS %I', v_conname);
  END LOOP;
END $$;

ALTER TABLE __SCHEMA__.doctor_fee_payouts
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'CASH',
  ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id),
  ADD COLUMN IF NOT EXISTS reference_no TEXT NULL,
  ADD COLUMN IF NOT EXISTS notes TEXT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'doctor_fee_payouts_method_chk'
      AND conrelid = '__SCHEMA__.doctor_fee_payouts'::regclass
  ) THEN
    ALTER TABLE __SCHEMA__.doctor_fee_payouts
      ADD CONSTRAINT doctor_fee_payouts_method_chk
      CHECK (payment_method IN ('CASH', 'BANK_TRANSFER', 'CHEQUE'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS doctor_fee_payouts_doctor_period_idx
  ON __SCHEMA__.doctor_fee_payouts (doctor_id, period_from, period_to);

CREATE INDEX IF NOT EXISTS doctor_fee_payouts_account_idx
  ON __SCHEMA__.doctor_fee_payouts (account_id)
  WHERE account_id IS NOT NULL;

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('034_account_links_and_doctor_payouts')
ON CONFLICT (version) DO NOTHING;
