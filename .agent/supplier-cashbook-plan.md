# Supplier Cash Book — Step-by-Step Implementation Plan (`hellodoc`)

This document outlines how to build a **Supplier Cash Book** (Supplier Outstanding, GRN Settlement, Split Payments, and Payment History Ledger) on top of the existing `clinic-inventory` module in `hellodoc`.

---

## 1. Current State in `hellodoc`

### Backend (`apps/api/src/clinic-inventory/`)
- **Tables (Tenant Schema):** `suppliers`, `grns`, `supplier_payments` (`id`, `supplier_id`, `grn_id`, `amount`, `payment_method`, `reference_no`, `paid_at`, `created_by`).
- **Existing Endpoints (`inventory.controller.ts`):**
  - `GET /clinic/inventory/suppliers` — list all suppliers
  - `GET /clinic/inventory/suppliers/:id` — single supplier profile (bills/GRNs, purchased items, payment history)
  - `POST /clinic/inventory/suppliers/:id/payments` — records a single payment row into `supplier_payments`

### Frontend (`apps/web/src/`)
- `pages/suppliers-page.tsx` — lists registered suppliers; clicking a row navigates to `/suppliers/:id`.
- `pages/supplier-profile-page.tsx` — shows a single supplier's `Total Billed`, `Total Paid`, `Balance`, `Bills/GRNs`, `Purchased Stock Items`, and `Payment History`.
- `features/inventory/components/record-supplier-payment-dialog.tsx` — single-method payment dialog for a supplier.

### What Is Missing
Currently, outstanding balances and payment histories are only visible **inside an individual supplier's profile**. There is no **global Supplier Cash Book** view across all suppliers to:
1. See total outstanding across all suppliers and all unpaid/partial GRNs in one place.
2. Settle a specific GRN directly from an Outstanding queue (`Pay GRN` with remaining balance calculation and split payment methods).
3. Record multi-GRN / advance payments (`Make Payment`).
4. View and filter the full **Supplier Cash Book Ledger** (`Payment History`) across all suppliers.

---

## 2. Step-by-Step Implementation

### Step 1: Database & Migration Check (`apps/api/src/tenant-migrations/`)
1. **Verify `grns` and `supplier_payments` columns:**
   - `grns` already has `total_amount` and `supplier_id`.
   - `supplier_payments` already has `supplier_id`, `grn_id` (nullable for advance/unallocated payments), `amount`, `payment_method`, `reference_no`, `paid_at`, `created_by`.
2. **Optional Enhancements (if needed):**
   - Add `notes TEXT NULL` and `payment_batch_id UUID NULL` to `supplier_payments` so split payments (e.g., Cash + Bank Transfer in one settlement) can be grouped together in Payment History.
   - Add `initial_credit` or use unallocated `supplier_payments` (`grn_id IS NULL`) to represent **Available Credit Pool** (advance payments / initial credit).

---

### Step 2: Backend APIs (`apps/api/src/clinic-inventory/`)

Update `inventory.dto.ts`, `inventory.controller.ts`, and `inventory.service.ts`:

1. **Global Outstanding Summary & Unpaid GRNs**
   - **Endpoint:** `GET /clinic/inventory/supplier-cashbook/outstanding`
   - **Query params:** `search`, `view` (`by_supplier` | `unpaid_grns`), `supplierId` (optional)
   - **Logic:**
     - Aggregate `grns` with `SUM(supplier_payments.amount)` grouped by `grn_id` to compute `paidAmount` and `remainingAmount = totalAmount - paidAmount`.
     - Derive GRN status:
       - `UNPAID` when `paidAmount == 0`
       - `PARTIAL` when `0 < paidAmount < totalAmount`
       - `PAID` when `paidAmount >= totalAmount`
     - Compute KPI cards:
       - `totalOutstanding`: sum of remaining amounts across all unpaid/partial GRNs
       - `suppliersWithOutstanding`: count of distinct suppliers with `balance > 0`
       - `unpaidOrdersCount`: count of GRNs with `status IN ('UNPAID', 'PARTIAL')`
       - `availableCreditPool`: sum of unallocated/advance payments (`grn_id IS NULL`) or supplier overpayments
     - Return both `bySupplier` summary list and `unpaidGrns` list.

2. **Global Supplier Cash Book / Payment History**
   - **Endpoint:** `GET /clinic/inventory/supplier-cashbook/payments`
   - **Query params:** `search`, `supplierId`, `paymentMethod`, `from`, `to`
   - **Logic:**
     - Query `supplier_payments` joined with `suppliers` (name) and `grns` (grn_no, invoice_no).
     - Filter by date range (`paid_at`), `supplier_id`, `payment_method`, and text search (GRN no, invoice no, reference no, supplier name).
     - Return `items` + `totalPaid` summary for the selected period.

3. **Upgrade Payment Recording (Split Payments + Validation)**
   - **Endpoint:** `POST /clinic/inventory/suppliers/:id/payments` (or add `POST /clinic/inventory/supplier-cashbook/pay-grn`)
   - **DTO:** Accept `lines: Array<{ paymentMethod: string; amount: number; referenceNo?: string }>`, optional `grnId`, `paidAt`, `notes`.
   - **Logic (inside a DB transaction):**
     - Validate supplier exists.
     - If `grnId` is provided, verify GRN belongs to supplier and check remaining balance so total payment does not exceed remaining (or handle excess as advance credit).
     - Generate a `payment_batch_id` (UUID) and insert one row per line into `supplier_payments`.

---

### Step 3: Frontend — Global Supplier Cash Book Page (`apps/web/src/`)

Create a dedicated page (e.g., `apps/web/src/pages/supplier-cashbook-page.tsx`) or upgrade `suppliers-page.tsx` with 4 top-level tabs:

1. **Tab 1: `Suppliers`**
   - Reuse the existing `SuppliersPage` table (search, status filter, Add Supplier, click row -> `/suppliers/:id`).

2. **Tab 2: `Outstanding`**
   - **4 KPI Summary Cards:**
     - `Total Outstanding (LKR)`
     - `Suppliers with Outstanding`
     - `Unpaid GRNs`
     - `Available Credit Pool (LKR)`
   - **Sub-view Toggle:** `By Supplier` | `Unpaid GRNs`
   - **`Unpaid GRNs` Table Columns:** `GRN No`, `Supplier`, `Date`, `Invoice No`, `Invoice Total (LKR)`, `Paid (LKR)`, `Outstanding (LKR)`, `Status` (`PARTIAL` / `UNPAID`), `Actions` (`Pay GRN` button).
   - **`By Supplier` Table Columns:** `Supplier Name`, `Total Billed`, `Total Paid`, `Outstanding`, `Unpaid GRNs`, `Actions` (`View Profile` / `Make Payment`).

3. **Tab 3: `Make Payment`**
   - Select a Supplier -> loads their unpaid/partial GRNs.
   - Allow settling one or multiple GRNs, or recording an advance/credit payment (`grnId = null`).
   - Support split payment methods (`+ Add another method`).

4. **Tab 4: `Payment History` (Cash Book Ledger)**
   - Filters: Date Range (`from` - `to`), Supplier, Payment Method (`CASH`, `BANK_TRANSFER`, `CHEQUE`, `CARD`), Search.
   - Table Columns: `Date`, `Supplier`, `GRN / Invoice`, `Method`, `Reference No`, `Amount (LKR)`.
   - Export to CSV button.

---

### Step 4: Upgrade `Pay GRN` Modal (`record-supplier-payment-dialog.tsx`)
1. Accept optional `grn` prop (`grnId`, `grnNo`, `invoiceTotal`, `alreadyPaid`, `remaining`).
2. Display header summary box: `Supplier`, `Invoice Total`, `Already Paid`, `Remaining`.
3. Support **multiple payment method rows** (`+ Add another method`):
   - Each row: `Method` (`Cash`, `Card`, `Bank Transfer`, `Cheque`), `Amount (LKR)`, `Reference No`.
   - Default first row `Amount` to `Remaining`.
   - Show live `Total Settling (LKR)` in the footer and validate `totalSettling > 0 && totalSettling <= remaining`.

---

### Step 5: Navigation & Routing (`apps/web/src/`)
1. Add route in your router (e.g., `/suppliers/cashbook` or `/finance/supplier-cashbook` or tab inside `/suppliers`).
2. Add sidebar link in `apps/web/src/layouts/clinic-layout.tsx` under Inventory or Finance (`Supplier Cash Book`).

---

### Step 6: Verification Checklist
- [ ] Create a GRN for a supplier -> verify it appears under `Outstanding` -> `Unpaid GRNs` with status `UNPAID`.
- [ ] Pay a partial amount via `Pay GRN` -> verify status becomes `PARTIAL`, `Paid` and `Outstanding` update, and entry appears in `Payment History`.
- [ ] Pay remaining amount using **2 split methods** (e.g. `Cash` + `Bank Transfer`) -> verify GRN disappears from `Unpaid GRNs` (`PAID`) and both lines appear in `Payment History`.
- [ ] Check `/suppliers/:id` (`SupplierProfilePage`) -> verify `Total Billed`, `Total Paid`, and `Balance` match the global Cash Book.
