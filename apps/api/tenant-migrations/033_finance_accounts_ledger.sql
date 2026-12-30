-- Tenant schema v033 — Finance & Accounts core tables:
--   finance_sequences, finance_accounts, finance_transactions, cheques, finance_cash_counts.
-- Monetary columns are NUMERIC(14,2) in LKR.

CREATE TABLE IF NOT EXISTS __SCHEMA__.finance_sequences (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE,
  tx_rec_seq BIGINT NOT NULL DEFAULT 0,
  tx_pay_seq BIGINT NOT NULL DEFAULT 0,
  tx_trf_seq BIGINT NOT NULL DEFAULT 0,
  tx_adj_seq BIGINT NOT NULL DEFAULT 0,
  tx_rev_seq BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT finance_sequences_singleton CHECK (id)
);

INSERT INTO __SCHEMA__.finance_sequences (id) VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS __SCHEMA__.finance_accounts (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL,
  bank_name TEXT NULL,
  branch_name TEXT NULL,
  account_number TEXT NULL,
  od_limit NUMERIC(14,2) NOT NULL DEFAULT 0,
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  opening_balance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NULL,
  CONSTRAINT finance_accounts_type_chk CHECK (account_type IN ('CASH', 'BANK')),
  CONSTRAINT finance_accounts_od_chk CHECK (od_limit >= 0)
);

-- Seed a default Main Cash Drawer if the tenant has no CASH account yet.
INSERT INTO __SCHEMA__.finance_accounts (
  id, name, account_type, opening_balance, opening_balance_date, is_default, active
)
SELECT
  '00000000-0000-4000-8000-00000000ca54'::uuid,
  'Main Cash Drawer',
  'CASH',
  0,
  CURRENT_DATE,
  TRUE,
  TRUE
WHERE NOT EXISTS (
  SELECT 1 FROM __SCHEMA__.finance_accounts WHERE account_type = 'CASH'
);

-- Only one default active account per account_type (CASH / BANK).
CREATE UNIQUE INDEX IF NOT EXISTS finance_accounts_one_default_per_type_uidx
  ON __SCHEMA__.finance_accounts (account_type)
  WHERE is_default = TRUE AND active = TRUE;

CREATE TABLE IF NOT EXISTS __SCHEMA__.finance_transactions (
  id UUID PRIMARY KEY,
  reference_no TEXT NOT NULL,
  account_id UUID NOT NULL REFERENCES __SCHEMA__.finance_accounts(id),
  tx_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tx_category TEXT NOT NULL,
  direction TEXT NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  party_type TEXT NULL,
  party_id UUID NULL,
  party_name TEXT NULL,
  description TEXT NOT NULL,
  external_reference TEXT NULL,
  source_table TEXT NULL,
  source_id UUID NULL,
  transfer_group_id UUID NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT finance_transactions_ref_unique UNIQUE (reference_no),
  CONSTRAINT finance_transactions_category_chk CHECK (
    tx_category IN (
      'RECEIPT',
      'REFUND',
      'SUPPLIER_PAYMENT',
      'DOCTOR_PAYOUT',
      'LAB_EXPENSE',
      'TRANSFER_IN',
      'TRANSFER_OUT',
      'CHEQUE_CLEAR',
      'ADJUSTMENT',
      'REVERSAL'
    )
  ),
  CONSTRAINT finance_transactions_direction_chk CHECK (direction IN ('CREDIT', 'DEBIT')),
  CONSTRAINT finance_transactions_amount_chk CHECK (amount > 0),
  CONSTRAINT finance_transactions_party_type_chk CHECK (
    party_type IS NULL OR party_type IN ('PATIENT', 'SUPPLIER', 'DOCTOR', 'OTHER')
  )
);

CREATE INDEX IF NOT EXISTS finance_transactions_account_date_idx
  ON __SCHEMA__.finance_transactions (account_id, tx_date ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS finance_transactions_date_idx
  ON __SCHEMA__.finance_transactions (tx_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS finance_transactions_category_idx
  ON __SCHEMA__.finance_transactions (tx_category, tx_date DESC);

CREATE INDEX IF NOT EXISTS finance_transactions_transfer_group_idx
  ON __SCHEMA__.finance_transactions (transfer_group_id)
  WHERE transfer_group_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS finance_transactions_source_uidx
  ON __SCHEMA__.finance_transactions (source_table, source_id, tx_category)
  WHERE source_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS __SCHEMA__.cheques (
  id UUID PRIMARY KEY,
  cheque_number TEXT NOT NULL,
  direction TEXT NOT NULL,
  party_type TEXT NOT NULL,
  party_id UUID NULL,
  party_name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  payable_date DATE NOT NULL,
  amount NUMERIC(14,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_HAND',
  account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id),
  source_table TEXT NULL,
  source_id UUID NULL,
  notes TEXT NULL,
  deposited_at TIMESTAMPTZ NULL,
  cleared_at TIMESTAMPTZ NULL,
  bounced_at TIMESTAMPTZ NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT cheques_direction_chk CHECK (direction IN ('INCOMING', 'OUTGOING')),
  CONSTRAINT cheques_party_type_chk CHECK (party_type IN ('PATIENT', 'SUPPLIER', 'DOCTOR', 'OTHER')),
  CONSTRAINT cheques_amount_chk CHECK (amount > 0),
  CONSTRAINT cheques_status_chk CHECK (status IN ('IN_HAND', 'DEPOSITED', 'CLEARED', 'BOUNCED'))
);

CREATE INDEX IF NOT EXISTS cheques_status_date_idx
  ON __SCHEMA__.cheques (status, payable_date ASC);

CREATE INDEX IF NOT EXISTS cheques_direction_idx
  ON __SCHEMA__.cheques (direction, created_at DESC);

CREATE INDEX IF NOT EXISTS cheques_account_idx
  ON __SCHEMA__.cheques (account_id)
  WHERE account_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS __SCHEMA__.finance_cash_counts (
  id UUID PRIMARY KEY,
  account_id UUID NOT NULL REFERENCES __SCHEMA__.finance_accounts(id),
  counted_amount NUMERIC(14,2) NOT NULL,
  book_balance NUMERIC(14,2) NOT NULL,
  variance NUMERIC(14,2) NOT NULL,
  notes TEXT NULL,
  counted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  counted_by UUID NOT NULL
);

CREATE INDEX IF NOT EXISTS finance_cash_counts_account_date_idx
  ON __SCHEMA__.finance_cash_counts (account_id, counted_at DESC);

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('033_finance_accounts_ledger')
ON CONFLICT (version) DO NOTHING;
