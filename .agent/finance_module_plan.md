# Finance & Accounts Module — Phased Implementation Plan (`hellodoc`)

This document outlines the phased implementation plan for the **Finance & Accounts** module in `hellodoc`, including:
- Dedicated **Finance** top-level navigation with sub-tabs: **Cash Drawer**, **Banks**, **Money Ledger**, **Cheques**, and **Outstanding**
- **Clinic Bank & Cash Account Management** (from Billing/Finance Settings and directly from Finance → `+ Add Bank`)
- **Account-level Tracking** on every `BANK_TRANSFER` / `CARD_EXTERNAL` / `CASH` payment across Invoices, POS, Refunds, Supplier Payments, Doctor Payouts, and Lab Expenses
- **Internal Transfers** (Cash ↔ Bank, Bank ↔ Bank) & **Manual Adjustments**
- **Cheque Lifecycle Management** (`IN_HAND` → `DEPOSITED` → `CLEARED` / `BOUNCED`) where bank balances update **only when cleared**
- **Doctor Payout Upgrade** (partial payouts, payment method, bank/cash account, reference number, notes)
- **Stock Ledger Date-Range Upgrade** (Opening Balance row, chronological movements with pills/counts, Closing Balance row)

> **Deferred to a Later Phase:** **Supplier Opening Balance** (`suppliers.opening_balance`, `opening_balance_type`, `opening_balance_date`) is intentionally excluded from the core Finance build and listed in the **Deferred / Future Phase** section at the bottom.

---

## Current State in `hellodoc` (Baseline)

| Module | Existing Tables (`tenant-migrations/`) | Gaps to Address |
| :--- | :--- | :--- |
| **Invoices & POS** | `invoices`, `payments`, `payment_refunds` (`009_billing.sql`) | No `account_id` linking bank/card/cash payments to a specific clinic account; no auto-post to a unified ledger. |
| **Suppliers** | `suppliers`, `grns`, `supplier_payments` (`012_inventory_suppliers.sql`, `031_supplier_cashbook.sql`) | No `account_id` on `supplier_payments`; no auto-post to a unified ledger. *(Supplier Opening Balance deferred.)* |
| **Doctors** | `doctor_fee_payouts` (`011_doctor_payouts.sql`) | Only marks a period paid (`UNIQUE (doctor_id, period_from, period_to)`). Missing `payment_method`, `account_id`, `reference_no`, `notes`, and partial payout support. |
| **Lab Expenses** | `lab_expenses` (`017_clinic_lab.sql`) | Has `payment_method` and `payment_status` (`PAID`/`PENDING`), but no `account_id` and no auto-post to a unified ledger. |
| **Stock Ledger** | `stock_ledger` (`012_inventory_suppliers.sql`) | `GET /clinic/inventory/stock-ledger` returns `{ items }` only — missing `openingBalance`, `closingBalance`, and type counts for the selected date range. |
| **Finance Accounts / Ledger / Cheques** | *None* | Need `finance_accounts`, `finance_transactions`, `finance_reconciliations`, and `cheques`. |

---

## Golden Architecture Rule

Do **not** build the Money Ledger by joining `payments`, `payment_refunds`, `supplier_payments`, `doctor_fee_payouts`, and `lab_expenses` at query time.

Instead, use **`finance_transactions`** as the **single source of truth** for all Cash and Bank balances:
- Whenever any payment/refund/payout/expense/transfer/adjustment/cheque-clear happens, insert row(s) into `finance_transactions` **inside the same database transaction**.
- **Date-Range Balance Formula** (for any account and `[from, to]`):
  - `Opening Balance = account.opening_balance + SUM(CREDIT - DEBIT WHERE tx_date < from)`
  - `Closing Balance = Opening Balance + SUM(CREDIT - DEBIT WHERE from <= tx_date <= to)`
- **Idempotency / No Duplicates:** Add a unique index on `(source_table, source_id, tx_category)` where `source_id IS NOT NULL` so auto-posted events can never be double-counted.

---

## Phase 1: Database Migrations (`apps/api/tenant-migrations/`)

### Migration `033_finance_accounts_ledger.sql`
Create the core Finance tables:

1. **`finance_accounts`** (Cash Drawers & Bank Accounts)
   - `id UUID PRIMARY KEY`
   - `name TEXT NOT NULL` (e.g., `Main Cash Drawer`, `BOC Current Account`, `Sampath Bank`)
   - `account_type TEXT NOT NULL CHECK (account_type IN ('CASH', 'BANK'))`
   - `bank_name TEXT NULL`
   - `branch_name TEXT NULL`
   - `account_number TEXT NULL`
   - `od_limit NUMERIC(14,2) NOT NULL DEFAULT 0`
   - `opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0`
   - `opening_balance_date DATE NOT NULL DEFAULT CURRENT_DATE`
   - `is_default BOOLEAN NOT NULL DEFAULT FALSE` (default account per `account_type` for `CASH` or `BANK_TRANSFER`/`CARD_EXTERNAL`)
   - `active BOOLEAN NOT NULL DEFAULT TRUE` (soft-disable instead of deleting so historical ledger rows stay intact)
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `created_by UUID NULL`
   - Seed a default **`Main Cash Drawer`** (`account_type = 'CASH'`, `is_default = TRUE`) if none exists.

2. **`finance_sequences`** (Singleton sequence generator)
   - `tx_rec_seq`, `tx_pay_seq`, `tx_trf_seq`, `tx_adj_seq`, `tx_rev_seq` for human-readable references (`TX-REC-26-0001`, `TX-PAY-26-0001`, `TX-TRF-26-0001`, `TX-ADJ-26-0001`).

3. **`finance_transactions`** (Unified Cash & Bank Ledger)
   - `id UUID PRIMARY KEY`
   - `reference_no TEXT NOT NULL UNIQUE`
   - `account_id UUID NOT NULL REFERENCES __SCHEMA__.finance_accounts(id)`
   - `tx_date TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `tx_category TEXT NOT NULL` CHECK IN:
     - `'RECEIPT'` (Invoice / POS payment IN)
     - `'REFUND'` (Patient refund OUT)
     - `'SUPPLIER_PAYMENT'` (Supplier settlement OUT)
     - `'DOCTOR_PAYOUT'` (Doctor fee payout OUT)
     - `'LAB_EXPENSE'` (Paid lab expense OUT)
     - `'TRANSFER_IN'` (Internal transfer IN)
     - `'TRANSFER_OUT'` (Internal transfer OUT)
     - `'CHEQUE_CLEAR'` (Cleared incoming/outgoing cheque)
     - `'ADJUSTMENT'` (Manual adjustment IN/OUT)
     - `'REVERSAL'` (Reversed/voided entry)
   - `direction TEXT NOT NULL CHECK (direction IN ('CREDIT', 'DEBIT'))`
     - `CREDIT` = Money IN (green)
     - `DEBIT` = Money OUT (red)
   - `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
   - `party_type TEXT NULL CHECK (party_type IN ('PATIENT', 'SUPPLIER', 'DOCTOR', 'OTHER'))`
   - `party_id UUID NULL`
   - `party_name TEXT NULL`
   - `description TEXT NOT NULL`
   - `external_reference TEXT NULL` (bank slip no / receipt no / cheque no)
   - `source_table TEXT NULL` (`'payments'`, `'payment_refunds'`, `'supplier_payments'`, `'doctor_fee_payouts'`, `'lab_expenses'`, `'cheques'`)
   - `source_id UUID NULL`
   - `transfer_group_id UUID NULL` (links the `DEBIT` + `CREDIT` pair for Internal Transfers)
   - `created_by UUID NOT NULL`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - Indexes:
     - `(account_id, tx_date ASC, created_at ASC)` for fast opening/closing & running balance queries
     - `UNIQUE (source_table, source_id, tx_category) WHERE source_id IS NOT NULL`

4. **`cheques`**
   - `id UUID PRIMARY KEY`
   - `cheque_number TEXT NOT NULL`
   - `direction TEXT NOT NULL CHECK (direction IN ('INCOMING', 'OUTGOING'))`
   - `party_type TEXT NOT NULL` (`'PATIENT'`, `'SUPPLIER'`, `'DOCTOR'`, `'OTHER'`)
   - `party_id UUID NULL`
   - `party_name TEXT NOT NULL`
   - `bank_name TEXT NOT NULL`
   - `payable_date DATE NOT NULL`
   - `amount NUMERIC(14,2) NOT NULL CHECK (amount > 0)`
   - `status TEXT NOT NULL DEFAULT 'IN_HAND' CHECK (status IN ('IN_HAND', 'DEPOSITED', 'CLEARED', 'BOUNCED'))`
   - `account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id)` (target bank account on deposit/clearance)
   - `source_table TEXT NULL`, `source_id UUID NULL`
   - `notes TEXT NULL`
   - `deposited_at TIMESTAMPTZ NULL`
   - `cleared_at TIMESTAMPTZ NULL`
   - `bounced_at TIMESTAMPTZ NULL`
   - `created_by UUID NOT NULL`
   - `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`

5. **`finance_cash_counts`** (Physical Cash Drawer Reconciliation)
   - `id UUID PRIMARY KEY`
   - `account_id UUID NOT NULL REFERENCES __SCHEMA__.finance_accounts(id)`
   - `counted_amount NUMERIC(14,2) NOT NULL`
   - `book_balance NUMERIC(14,2) NOT NULL`
   - `variance NUMERIC(14,2) NOT NULL` (`counted_amount - book_balance`)
   - `notes TEXT NULL`
   - `counted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
   - `counted_by UUID NOT NULL`

### Migration `034_account_links_and_doctor_payouts.sql`
Link existing payment tables to `finance_accounts` and upgrade `doctor_fee_payouts`:

1. **`payments`:** `ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);`
2. **`payment_refunds`:** `ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);`
3. **`supplier_payments`:** `ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);`
4. **`lab_expenses`:** `ADD COLUMN IF NOT EXISTS account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id);`
5. **`doctor_fee_payouts`:**
   - Drop `UNIQUE (doctor_id, period_from, period_to)` constraint to allow **partial payouts** across multiple settlements.
   - Add columns:
     - `payment_method TEXT NOT NULL DEFAULT 'CASH' CHECK (payment_method IN ('CASH', 'BANK_TRANSFER', 'CHEQUE'))`
     - `account_id UUID NULL REFERENCES __SCHEMA__.finance_accounts(id)`
     - `reference_no TEXT NULL`
     - `notes TEXT NULL`

---

## Phase 2: Backend Finance Module (`apps/api/src/clinic-finance/`)

Create a new NestJS module `clinic-finance` and register it in `app.module.ts`.

### 1. Accounts CRUD (used by both Settings & Finance UI)
- `GET /clinic/finance/accounts` — list all accounts (`?type=CASH|BANK&includeInactive=true`) with **live current balance** + `pendingIncomingCheques` per bank account.
- `POST /clinic/finance/accounts` — create Bank or Cash account (name, bank name, branch, account number, opening balance, opening balance date, OD limit, isDefault).
- `PATCH /clinic/finance/accounts/:id` — edit account details, opening balance, OD limit, default flag, active toggle.

### 2. Core Ledger Service (`FinanceLedgerService`)
Reusable transactional helper method `postTransaction(client, dto)` called by:
- `clinic-billing` (`payments` → `RECEIPT`/`CREDIT`; `payment_refunds` → `REFUND`/`DEBIT`; `doctor_fee_payouts` → `DOCTOR_PAYOUT`/`DEBIT`)
- `clinic-inventory` (`supplier_payments` → `SUPPLIER_PAYMENT`/`DEBIT`)
- `clinic-lab` (`lab_expenses` where `payment_status = 'PAID'` → `LAB_EXPENSE`/`DEBIT`)
- `clinic-finance` (Internal Transfers, Adjustments, Cheque Clearances)

**Endpoints:**
- `GET /clinic/finance/ledger`
  - Query params: `accountId` (optional; omit for all accounts), `accountType` (`CASH` | `BANK`), `from`, `to`, `category`, `direction`, `search`
  - Returns:
    - `openingBalance` (as of `from`)
    - `totalCredit` (Money IN in range)
    - `totalDebit` (Money OUT in range)
    - `netMovement` (`totalCredit - totalDebit`)
    - `closingBalance` (`openingBalance + netMovement`)
    - `cashFlowSeries`: daily `{ date, credit, debit }` array for the line chart
    - `items`: chronological rows with running `balanceAfter`
- `POST /clinic/finance/transfers`
  - Body: `{ fromAccountId, toAccountId, amount, txDate, referenceNo?, notes? }`
  - Inserts **2 linked rows** (`TRANSFER_OUT`/`DEBIT` + `TRANSFER_IN`/`CREDIT`) sharing `transfer_group_id` inside one DB transaction.
- `POST /clinic/finance/adjustments`
  - Body: `{ accountId, direction: 'CREDIT' | 'DEBIT', amount, txDate, description, referenceNo? }`
- `POST /clinic/finance/reconciliations`
  - Saves a physical cash drawer count (`counted_amount` vs current `book_balance` → flags `Reconciliation Required` when `variance !== 0`).
- `GET /clinic/finance/reconciliations/latest?accountId=...`

### 3. Cheques Endpoints
- `GET /clinic/finance/cheques`
  - Query params: `direction` (`INCOMING` | `OUTGOING`), `status`, `from`, `to`, `search`
  - Returns `summary` (`totalIncomingValue`, `inHandAmount`/`count`, `depositedAmount`/`count`, `clearedCount`, `bouncedCount`) + `items`.
- `POST /clinic/finance/cheques` — record incoming/outgoing cheque (`status = 'IN_HAND'`).
- `POST /clinic/finance/cheques/:id/deposit` — set `status = 'DEPOSITED'`, store `account_id`, `deposited_at`.
- `POST /clinic/finance/cheques/:id/clear` — inside DB transaction: set `status = 'CLEARED'`, `cleared_at`, and post `CHEQUE_CLEAR` to `finance_transactions` (`INCOMING` → `CREDIT`, `OUTGOING` → `DEBIT`).
- `POST /clinic/finance/cheques/:id/bounce` — set `status = 'BOUNCED'`, `bounced_at`, optional reason (does **not** update bank balance if it was never cleared; if reversing a cleared cheque, post a `REVERSAL`).

### 4. Global Outstanding Summary Endpoint
- `GET /clinic/finance/outstanding`
  - **Receivables (Money to receive):** Unpaid / partial `invoices` (`invoice_total - paid + refunded > 0`).
  - **Payables (Money to pay):**
    - Unpaid / partial `grns` / supplier balances (`grns.total_amount - supplier_payments.amount`).
    - Doctor payable balances (`earned_fee - SUM(doctor_fee_payouts.amount)`).
    - Pending `lab_expenses` (`payment_status = 'PENDING'`).

---

## Phase 3: Integrate Existing Modules with `account_id` & Auto-Posting

Update DTOs, services, and frontend forms so every bank transfer / card payment **captures which bank account was used**:

1. **Billing Settings (`apps/web/src/pages/billing-settings-page.tsx`)**
   - Add a **Bank & Cash Accounts** card where clinic admins can add, edit, set default, and deactivate clinic bank accounts / cash drawers.
2. **Invoices & POS (`clinic-billing`)**
   - Payment modal & Refund modal: when method is `BANK_TRANSFER` or `CARD_EXTERNAL`, show required **Bank Account** dropdown (pre-selected to default bank). When `CASH`, default to `Main Cash Drawer`.
   - Auto-post `RECEIPT` (`CREDIT`) / `REFUND` (`DEBIT`) to `finance_transactions`.
3. **Supplier Cash Book (`clinic-inventory`)**
   - In `record-supplier-payment-dialog.tsx`: for each split payment line:
     - `BANK_TRANSFER` / `CARD` → required **Bank Account** dropdown.
     - `CASH` → **Cash Drawer** account.
     - `CHEQUE` → create row in `cheques` (`direction = 'OUTGOING'`, `status = 'IN_HAND'`).
   - Auto-post cash/bank lines as `SUPPLIER_PAYMENT` (`DEBIT`).
4. **Doctor Payouts (`clinic-billing` / Doctor payout dialog)**
   - Upgrade form to capture: `amount` (supports partial payout), `paymentMethod` (`CASH` | `BANK_TRANSFER` | `CHEQUE`), `accountId` (when Cash/Bank), `referenceNo`, `paidAt`, `notes`.
   - Auto-post cash/bank payouts as `DOCTOR_PAYOUT` (`DEBIT`), or create an `OUTGOING` cheque if method is `CHEQUE`.
   - Display **Total Earned**, **Total Paid**, **Outstanding**, and **Payout History** per doctor.
5. **Lab Expenses (`clinic-lab`)**
   - Add `accountId` selector when marking an expense as `PAID`.
   - Auto-post `LAB_EXPENSE` (`DEBIT`) to `finance_transactions` when status becomes `PAID`.

---

## Phase 4: Finance UI (`apps/web/src/pages/finance-*.tsx`)

Add a dedicated top-level **Finance** navigation group with sub-tabs:

1. **`Cash Drawer` tab**
   - Cash drawer account switcher (if multiple drawers).
   - KPI cards: `Opening Balance`, `Total Credit (IN)`, `Total Debit (OUT)`, `Closing Balance`.
   - Physical reconciliation banner: `Physical Cash Drawer · Last Counted: LKR X · ERP Book: LKR Y` + `Reconciliation Required` button/modal.
   - Filtered Ledger table (date range, search, category pills).

2. **`Banks` tab**
   - Top actions: `Edit Balance / Bank`, `+ Add Bank`.
   - Horizontal **Bank Account sub-tabs** showing each bank's live balance (e.g., `BOC Current Account · LKR 6,964,658.50`, `Sampath Bank · LKR 6,828,002.50`).
   - Hero dark card: **Net Movement** (`Credits in` / `Debits out`).
   - **Cash Flow** line chart (`Credit` green line vs `Debit` red line across selected date range).
   - 5 KPI cards: `Opening Balance`, `Closing Balance`, `Available Balance (Bank + OD)`, `OD Balance (available)`, `Pending Incoming Cheques`.
   - Below: Ledger table filtered to the selected bank account.

3. **`Money Ledger` tab**
   - All accounts combined (with account dropdown filter).
   - 4 KPI cards: `Opening Balance`, `Total Credit (Money in)`, `Total Debit (Money out)`, `Closing Balance`.
   - Filter pills: `All Transactions`, `Deposits`, `Withdrawals`, `Internal Transfers`, `Adjustments`.
   - Actions: `Adjustment`, `Record Transaction` (Internal Transfer / Manual Entry), `Export PDF` / `Export CSV`.
   - Columns: `DATE & TIME` | `REFERENCE` | `TRANSACTION TYPE` | `DESCRIPTION` | `PARTY` | `CREDIT (LKR)` | `DEBIT (LKR)` | `BALANCE (LKR)`.

4. **`Cheques` tab**
   - Info banner: *"Bank balance updates when cleared."*
   - Hero summary card: `INCOMING CHEQUE VALUE` + 4 mini cards (`In Hand`, `Deposited`, `Cleared`, `Bounced`).
   - Tabs: `All Cheques`, `Incoming Cheques`, `Cheques in Hand`, `Outgoing Cheques`.
   - Row actions: `Deposit`, `Clear to Bank` (select bank account), `Mark Bounced`, `Details`.

5. **`Outstanding` tab**
   - Summary KPIs: `Total Receivables (Invoices)` vs `Total Payables (Suppliers + Doctors + Pending Lab Expenses)`.
   - Drill-down lists linking directly to Invoice / GRN / Doctor Payout actions.

---

## Phase 5: Stock Ledger Date-Range Upgrade (`apps/web/src/pages/stock-ledger-page.tsx`)

Upgrade the existing Stock Ledger to match the Opening → Movements → Closing layout:

### Backend (`GET /clinic/inventory/stock-ledger`)
- When `stockItemId` (single item) + `from` + `to` are provided, return:
  - `openingBalance`: last `balance_after` strictly before `from` (or `0` if none).
  - `items`: movements within `[from, to]` ordered chronologically (`ORDER BY transaction_date ASC, created_at ASC`).
  - `closingBalance`: `openingBalance + SUM(credit_qty - debit_qty)` within range.
  - `counts`: `{ ALL, GRN, SELL, EXPIRED_WRITEOFF, ADJUSTMENT }` (for filter pills).

### Frontend (`stock-ledger-page.tsx`)
- Top-right summary badges: **`Opening Balance (qty)`** and **`Closing Balance (qty)`**.
- Filter pills with counts: `All`, `GRN (In)`, `Sell (Out)`, `Expired Write-off`, `Adjustment`.
- Table layout:
  - **Top row:** `Opening Balance (<from date>)` → Opening Qty in right-most `BALANCE` column.
  - **Middle rows:** Chronological movements (`STOCK IN` green `+qty`, `STOCK OUT` red `-qty`, running `BALANCE`).
  - **Bottom row:** `Closing Balance (<to date>)` → Closing Qty in right-most `BALANCE` column.
- Keep pagination footer cleanly below the closing balance row.

---

## Deferred / Future Phase: Supplier Opening Balance

*(Explicitly out of scope for the current Finance build — to be implemented later.)*
- Add `opening_balance NUMERIC(14,2) DEFAULT 0`, `opening_balance_type TEXT CHECK (IN ('PAYABLE', 'ADVANCE'))`, and `opening_balance_date DATE NULL` to `suppliers`.
- Add optional Opening Balance fields to the Supplier registration form.
- Include Opening Balance in Supplier Outstanding calculations **only** (never insert a row into `finance_transactions`, because no Cash or Bank moved).

---

## Recommended Execution Order

1. **Phase 1:** Write and verify migrations `033_finance_accounts_ledger.sql` and `034_account_links_and_doctor_payouts.sql`.
2. **Phase 2:** Build `clinic-finance` NestJS module (Accounts CRUD, Ledger service & queries, Transfers, Adjustments, Reconciliations, Cheques, Outstanding).
3. **Phase 3:** Add **Bank & Cash Accounts** to Billing Settings + wire `account_id` and auto-posting into Invoices/POS, Refunds, Supplier Payments, Doctor Payouts, and Lab Expenses.
4. **Phase 4:** Build **Finance** page UI (`Cash Drawer`, `Banks`, `Money Ledger`, `Cheques`, `Outstanding`) + navigation.
5. **Phase 5:** Upgrade **Stock Ledger** date-range Opening/Closing balance view.
6. **Later:** Implement Supplier Opening Balance.


වැදගත් note එකක්: Plan එකේ තිබුණට Billing Settings Bank & Cash Accounts card, Lab Expenses account dropdown, සහ Stock Ledger Opening/Closing rows කියන 3 දැනට UI එකේ wire වෙලා නෑ (Section 8 එකේ දාලා තියෙනවා).