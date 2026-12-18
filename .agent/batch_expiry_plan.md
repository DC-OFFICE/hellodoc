# Batch-Wise Stock, Expiry Tracking & FEFO Plan (HelloDoc)

> [!IMPORTANT]
> **මෙම ලේඛනයේ අරමුණ:**  
> HelloDoc Clinic SaaS පද්ධතියේ Pharmacy / Inventory (`clinic-inventory`) සහ POS Billing (`clinic-billing`) සඳහා **Batch Number + Expiry Date tracking**, **FEFO (First Expired, First Out) auto-deduction**, සහ **Expiry Alerts** පද්ධතිය Phase-by-Phase ගොඩනැගීමේ සම්පූර්ණ සැලැස්මයි.
>
> **Unit-Wise Compatibility සටහන:**  
> දැනට system එකේ GRN සහ POS ක්‍රියාත්මක වන්නේ Base Unit (`Tablets`, `Bottles`, `Pieces` ආදිය) වලින් නිසා, `stock_batches` table එකේ සියලුම quantities save වන්නේ **Base Unit** එකෙනි. පසුව Multi-Unit Conversion (`Box` / `Card`) එකතු කළ විට GRN සහ POS වලට `qty × conversion_factor` multiplier එක පමණක් add කිරීමෙන් මෙය සම්පූර්ණයෙන්ම compatible වේ.

---

## 1. සමස්ත පද්ධතියේ දළ සැලැස්ම (System Overview)

```mermaid
flowchart LR
    A["1. GRN Entry<br/>(Batch No + Expiry Date)"] -->|Creates Batch| B["2. stock_batches<br/>(remaining_qty, expiry_date)"]
    A -->|Credit + batch_id| C["3. stock_ledger<br/>(Batch-Level Audit)"]
    B -->|Syncs Total| D["4. stock_items<br/>(current_stock)"]
    E["5. POS Sell / Lab Consumable<br/>(FEFO Deduction)"] -->|Deducts Earliest<br/>Non-Expired Batch| B
    E -->|Debit + batch_id| C
    B -->|30/60/90 Days & Expired| F["6. Expiry Alerts<br/>(Inventory & Dashboard)"]
```

> [!NOTE]
> **Tech Stack & Codebase මතක තබා ගත යුතු කරුණු:**
> - **Backend:** NestJS (`apps/api/src/`) + PostgreSQL (Multi-tenant schema isolation).
> - **Database Migrations:** `apps/api/tenant-migrations/` ඇතුළේ `__SCHEMA__.` prefix එක සමඟ සාදන්න (ඊළඟ migration file එක: `020_stock_batches_expiry.sql`).
> - **Frontend:** React + TypeScript (`apps/web/src/`), React Hook Form + Zod, Radix UI.
> - **Affected Existing Files:**
>   - `apps/api/src/clinic-inventory/inventory.service.ts`, `inventory.controller.ts`, `dto/inventory.dto.ts`
>   - `apps/api/src/clinic-billing/billing.service.ts` (POS `STOCK` sell + `LAB_CONSUMABLE` auto-deduction)
>   - `apps/web/src/features/inventory/components/create-grn-dialog.tsx` & `grn-detail-dialog.tsx`
>   - `apps/web/src/pages/stock-master-page.tsx` & `stock-ledger-page.tsx`
>   - `apps/web/src/features/billing/components/PosRegister.tsx`

---

## 2. Phases සාරාංශය (Phase Roadmap)

| Phase | අංශය (Focus Area) | ප්‍රධාන වැඩ කොටස (Key Deliverables) | තත්ත්වය (Status) |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Database Migration | `020_stock_batches_expiry.sql` — `stock_batches`, `grn_items` & `stock_ledger` columns, legacy stock backfill | ✅ Done |
| **Phase 2** | Backend (`clinic-inventory`) | GRN batch creation, Item batches list, Expiry alerts (30/60/90d & Expired), Expired batch write-off | ✅ Done |
| **Phase 3** | Backend (`clinic-billing`) | Non-expired stock availability check + **FEFO** multi-batch deduction (POS + Lab Consumables) | ✅ Done |
| **Phase 4** | Frontend (Inventory & POS) | GRN Batch/Expiry inputs, Stock Master Batches drawer & Expiry Alerts tab, POS sellable stock & Ledger batch column | ✅ Done |
| **Phase 5** | Testing & Verification | FEFO split-batch test, Expired block test, Legacy backfill check, Typecheck & build | ✅ Done |

---

## 3. Phase-by-Phase සවිස්තරාත්මක උපදෙස්

### Phase 1: Database Migration (`020_stock_batches_expiry.sql`)

`apps/api/tenant-migrations/020_stock_batches_expiry.sql` ලෙස අලුත් tenant migration file එකක් සාදන්න:

1. **`__SCHEMA__.stock_batches` Table:**
   - `id` (`UUID PRIMARY KEY`)
   - `stock_item_id` (`UUID NOT NULL REFERENCES __SCHEMA__.stock_items(id)`)
   - `grn_item_id` (`UUID NULL REFERENCES __SCHEMA__.grn_items(id) ON DELETE SET NULL`) — *(legacy backfill හෝ opening stock සඳහා NULL විය හැක)*
   - `batch_number` (`TEXT NOT NULL`)
   - `expiry_date` (`DATE NULL`) — *(Syringes/Gloves වැනි expire නොවන `LAB_CONSUMABLE` items සඳහා optional/NULL)*
   - `initial_qty` (`NUMERIC(14,2) NOT NULL`, `CHECK (initial_qty > 0)`)
   - `remaining_qty` (`NUMERIC(14,2) NOT NULL`, `CHECK (remaining_qty >= 0)`)
   - `buying_price` (`NUMERIC(14,2) NOT NULL`, `CHECK (buying_price >= 0)`)
   - `selling_price` (`NUMERIC(14,2) NOT NULL`, `CHECK (selling_price >= 0)`)
   - `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
   - **Indexes:**
     - `(stock_item_id, expiry_date ASC NULLS LAST, created_at ASC)` — *FEFO query වේගවත් කිරීමට*
     - `(expiry_date)` WHERE `remaining_qty > 0` — *Expiry alerts වේගවත් කිරීමට*

2. **`__SCHEMA__.grn_items` Update:**
   - `ADD COLUMN IF NOT EXISTS batch_number TEXT NULL`
   - `ADD COLUMN IF NOT EXISTS expiry_date DATE NULL`

3. **`__SCHEMA__.stock_ledger` Update:**
   - `ADD COLUMN IF NOT EXISTS batch_id UUID NULL REFERENCES __SCHEMA__.stock_batches(id)`
   - `stock_ledger_type_chk` constraint එක `'GRN'`, `'SELL'`, `'EXPIRED_WRITEOFF'` (හෝ `'ADJUSTMENT'`) support කරන ලෙස update කරන්න.

4. **Legacy Stock Backfill (ඉතා වැදගත්):**
   - Migration එක run වෙද්දී දැනටමත් `current_stock > 0` ඇති `stock_items` සඳහා `batch_number = 'OPENING'`, `expiry_date = NULL`, `initial_qty = current_stock`, `remaining_qty = current_stock` ලෙස `stock_batches` වලට record එක බැගින් auto-insert කරන්න.
   - එවිට පරණ stock කිසිවක් අතරමග හිර නොවී FEFO හරහා sell කළ හැක.

---

### Phase 2: Backend (`clinic-inventory`)

1. **DTO Updates (`apps/api/src/clinic-inventory/dto/inventory.dto.ts`):**
   - `CreateGrnItemDto` වෙත `batchNumber` (`string`, required for `MEDICINE`, optional for `LAB_CONSUMABLE` හෝ default trimmed string) සහ `expiryDate` (`YYYY-MM-DD`, optional/required validation) එකතු කරන්න.
   - Write-off / adjustment සඳහා `WriteOffBatchDto` (`batchId`, `reason`/`notes`) සාදන්න.

2. **GRN Creation (`InventoryService.createGrn`):**
   - `grn_items` insert කරද්දී `batch_number` සහ `expiry_date` save කරන්න.
   - ඒ සමඟම `stock_batches` table එකට `remaining_qty = line.quantity`, `buying_price`, `selling_price` සමඟ නව batch record එකක් insert කරන්න.
   - `stock_ledger` (`GRN`) entry එකේ `batch_id` save කරන්න.

3. **New Endpoints (`InventoryController` & `InventoryService`):**
   - `GET /clinic/inventory/stock-items/:id/batches` — Item එකක batches (Active, Depleted, Expired) `expiry_date ASC` අනුව list කිරීම.
   - `GET /clinic/inventory/expiry-alerts?days=90` — `remaining_qty > 0` ඇති:
     - `expired` (`expiry_date < CURRENT_DATE`)
     - `expiringSoon` (`expiry_date >= CURRENT_DATE AND expiry_date <= CURRENT_DATE + days`) — 30 / 60 / 90 days buckets වලට categorize කර return කිරීම.
   - `POST /clinic/inventory/batches/:batchId/write-off` — Expire වූ batch එකක `remaining_qty` එක `0` කර, `stock_items.current_stock` අඩු කර, `stock_ledger` එකේ `EXPIRED_WRITEOFF` ලෙස log කිරීම.

4. **Stock Items List (`listStockItems`):**
   - `currentStock` (මුළු stock) සමඟ `sellableStock` (`remaining_qty` sum where `expiry_date IS NULL OR expiry_date >= CURRENT_DATE`) සහ `nearestExpiryDate` return කිරීම.

---

### Phase 3: Backend FEFO Deduction (`clinic-billing`)

`apps/api/src/clinic-billing/billing.service.ts` හි stock check සහ deduction logic update කිරීම:

1. **Availability Check (Invoice Create / Update / Checkout):**
   - `stock_items.current_stock` වෙනුවට **non-expired batches** වල එකතුව check කරන්න:
     ```sql
     SELECT COALESCE(SUM(remaining_qty), 0)::text AS sellable_stock
     FROM __SCHEMA__.stock_batches
     WHERE stock_item_id = $1
       AND remaining_qty > 0
       AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
     ```
   - Expire වූ stock පමණක් තිබේ නම් `INSUFFICIENT_STOCK` error එක (පැහැදිලි message එකක් සමඟ: *"All available stock is expired"* වැනි) return කරන්න.

2. **FEFO Deduction Helper (`deductStockFefo`):**
   - POS `STOCK` items සහ `LAB` items වල attached `LAB_CONSUMABLE` stock දෙකම සඳහා එකම shared helper එකක් භාවිතා කරන්න:
   - `stock_batches` rows lock කරන්න (`FOR UPDATE`):
     ```sql
     SELECT id, remaining_qty::text, batch_number, expiry_date
     FROM __SCHEMA__.stock_batches
     WHERE stock_item_id = $1
       AND remaining_qty > 0
       AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
     ORDER BY expiry_date ASC NULLS LAST, created_at ASC
     FOR UPDATE
     ```
   - `needed = line.quantity` අවසන් වන තුරු batches loop කරමින්:
     - `take = Math.min(needed, batchRemaining)`
     - `stock_batches.remaining_qty = remaining_qty - take`
     - `stock_items.current_stock` update කරන්න
     - `stock_ledger` එකට `SELL` row එකක් `batch_id = batch.id`, `debit_qty = take` සමඟ insert කරන්න *(එක් POS sale එකක් batches 2කින් ගත්තොත් ledger rows 2ක් වැටේ — balance_after නිවැරදිව sequential වේ)*.

---

### Phase 4: Frontend Updates

1. **GRN Creation & Details:**
   - [create-grn-dialog.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/features/inventory/components/create-grn-dialog.tsx):
     - සෑම item row එකකටම **Batch No** input එක සහ **Expiry Date** date picker එක එකතු කරන්න.
     - Added items table එකේ Batch No සහ Expiry Date columns පෙන්වන්න.
   - [grn-detail-dialog.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/features/inventory/components/grn-detail-dialog.tsx):
     - GRN items table එකේ Batch No සහ Expiry Date පෙන්වන්න.

2. **Stock Master & Expiry Alerts ([stock-master-page.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/pages/stock-master-page.tsx)):**
   - Item row එකේ **Nearest Expiry** badge එකක් (උදා: Red if expired / Amber if < 30 days) සහ **Batches** button එකක් දාන්න.
   - **Batches Modal/Drawer:** Item එකේ සියලුම batches (`Batch No`, `Expiry Date`, `Initial Qty`, `Remaining Qty`, `Buying/Selling Price`, Status badge) සහ Expired batches සඳහා **Write-off** button එක.
   - **Expiry Alerts Tab / Banner:** Expiring in 30 / 60 / 90 days සහ Expired items filter කර බැලීමට.

3. **POS Register ([PosRegister.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/features/billing/components/PosRegister.tsx)):**
   - `sellableStock` (non-expired stock) පෙන්වන්න.
   - මුළු stock එකම expire වී ඇත්නම් `Expired / Out of sellable stock` ලෙස disable/warn කරන්න.

4. **Stock Ledger ([stock-ledger-page.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/pages/stock-ledger-page.tsx)):**
   - Ledger table එකේ **Batch No / Expiry** column එක පෙන්වන්න.

---

### Phase 5: Testing & Verification

- [x] **Legacy Backfill Test:** Migration run කළ පසු පරණ `current_stock > 0` items වලට `OPENING` batch හැදී ඇත්ද සහ POS එකෙන් sell කළ හැකිද පරීක්ෂා කිරීම.
- [x] **FEFO Multi-Batch Test:** එකම item එකට `2027-06-30` (Qty 5) සහ `2028-01-15` (Qty 10) batches දෙකක් GRN දමා, POS එකෙන් Qty 8ක් sell කළ විට Batch 1 → `0` සහ Batch 2 → `7` වී ledger rows 2ක් වැටෙන බව verify කිරීම.
- [x] **Expired Block Test:** Past expiry date එකක් ඇති batch එකක් POS එකේදී sell කිරීමට උත්සාහ කළ විට block වන බව සහ Write-off කළ හැකි බව verify කිරීම.
- [x] **Lab Consumable FEFO Test:** Lab test එකක් bill කළ විට attached `LAB_CONSUMABLE` item එකත් FEFO හරහා deduct වන බව verify කිරීම.
