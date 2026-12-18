-- Tenant schema v017 — In-house clinic lab services, orders, expenses, and invoice_items LAB support.

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_sequences (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE,
  service_seq BIGINT NOT NULL DEFAULT 0,
  order_seq BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT lab_sequences_singleton CHECK (id)
);

INSERT INTO __SCHEMA__.lab_sequences (id) VALUES (TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_services (
  id UUID PRIMARY KEY,
  service_code TEXT NOT NULL,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  selling_price NUMERIC(14,2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT lab_services_code_unique UNIQUE (service_code),
  CONSTRAINT lab_services_category_chk CHECK (
    category IN ('HEMATOLOGY', 'BIOCHEMISTRY', 'URINALYSIS', 'SEROLOGY', 'MICROBIOLOGY', 'OTHER')
  ),
  CONSTRAINT lab_services_price_chk CHECK (selling_price >= 0)
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_service_items (
  id UUID PRIMARY KEY,
  lab_service_id UUID NOT NULL REFERENCES __SCHEMA__.lab_services(id) ON DELETE CASCADE,
  stock_item_id UUID NOT NULL REFERENCES __SCHEMA__.stock_items(id),
  quantity NUMERIC(14,2) NOT NULL,
  unit_cost_snapshot NUMERIC(14,2) NOT NULL,
  CONSTRAINT lab_service_items_qty_chk CHECK (quantity > 0),
  CONSTRAINT lab_service_items_cost_chk CHECK (unit_cost_snapshot >= 0),
  CONSTRAINT lab_service_items_unique UNIQUE (lab_service_id, stock_item_id)
);

CREATE INDEX IF NOT EXISTS lab_service_items_service_idx
  ON __SCHEMA__.lab_service_items (lab_service_id);

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_service_additional_costs (
  id UUID PRIMARY KEY,
  lab_service_id UUID NOT NULL REFERENCES __SCHEMA__.lab_services(id) ON DELETE CASCADE,
  cost_type TEXT NOT NULL,
  label TEXT NULL,
  amount NUMERIC(14,2) NOT NULL,
  CONSTRAINT lab_service_add_cost_type_chk CHECK (
    cost_type IN ('MACHINE_USAGE', 'SAMPLE_HANDLING', 'REAGENT_BUFFER', 'ELECTRICITY_MISC', 'OTHER')
  ),
  CONSTRAINT lab_service_add_cost_amount_chk CHECK (amount >= 0)
);

CREATE INDEX IF NOT EXISTS lab_service_add_costs_service_idx
  ON __SCHEMA__.lab_service_additional_costs (lab_service_id);

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_orders (
  id UUID PRIMARY KEY,
  order_number TEXT NOT NULL,
  patient_id UUID NOT NULL REFERENCES __SCHEMA__.patients(id),
  invoice_id UUID NULL REFERENCES __SCHEMA__.invoices(id),
  invoice_item_id UUID NULL,
  lab_service_id UUID NOT NULL REFERENCES __SCHEMA__.lab_services(id),
  service_name_snapshot TEXT NOT NULL,
  selling_price NUMERIC(14,2) NOT NULL,
  items_cost_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  additional_cost_total NUMERIC(14,2) NOT NULL DEFAULT 0,
  total_cost NUMERIC(14,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PENDING',
  result_summary TEXT NULL,
  result_notes TEXT NULL,
  ordered_by UUID NULL,
  completed_by UUID NULL,
  ordered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ NULL,
  CONSTRAINT lab_orders_number_unique UNIQUE (order_number),
  CONSTRAINT lab_orders_status_chk CHECK (status IN ('PENDING', 'COMPLETED')),
  CONSTRAINT lab_orders_money_chk CHECK (
    selling_price >= 0 AND items_cost_total >= 0 AND additional_cost_total >= 0 AND total_cost >= 0
  )
);

CREATE INDEX IF NOT EXISTS lab_orders_status_date_idx
  ON __SCHEMA__.lab_orders (status, ordered_at DESC);

CREATE INDEX IF NOT EXISTS lab_orders_patient_idx
  ON __SCHEMA__.lab_orders (patient_id, ordered_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.lab_expenses (
  id UUID PRIMARY KEY,
  expense_date DATE NOT NULL,
  expense_type TEXT NOT NULL,
  title TEXT NOT NULL,
  vendor_name TEXT NULL,
  invoice_ref_no TEXT NULL,
  amount NUMERIC(14,2) NOT NULL,
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'PAID',
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID NOT NULL,
  CONSTRAINT lab_expenses_type_chk CHECK (
    expense_type IN ('EQUIPMENT_MAINTENANCE', 'BULK_REAGENTS', 'STAFF_SALARY', 'WASTE_DISPOSAL', 'UTILITIES_OTHER')
  ),
  CONSTRAINT lab_expenses_amount_chk CHECK (amount >= 0),
  CONSTRAINT lab_expenses_method_chk CHECK (payment_method IN ('CASH', 'BANK_TRANSFER', 'CARD')),
  CONSTRAINT lab_expenses_status_chk CHECK (payment_status IN ('PAID', 'PENDING'))
);

CREATE INDEX IF NOT EXISTS lab_expenses_date_idx
  ON __SCHEMA__.lab_expenses (expense_date DESC);

ALTER TABLE __SCHEMA__.invoice_items
  ADD COLUMN IF NOT EXISTS lab_service_id UUID NULL REFERENCES __SCHEMA__.lab_services(id);

ALTER TABLE __SCHEMA__.invoice_items
  DROP CONSTRAINT IF EXISTS invoice_items_type_chk;

ALTER TABLE __SCHEMA__.invoice_items
  ADD CONSTRAINT invoice_items_type_chk CHECK (item_type IN ('SERVICE', 'STOCK', 'LAB'));

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('017_clinic_lab')
ON CONFLICT (version) DO NOTHING;
