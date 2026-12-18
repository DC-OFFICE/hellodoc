# In-House Clinic Lab Module (`clinic-lab`) — Development Plan (HelloDoc)

> [!IMPORTANT]
> **මෙම ලේඛනයේ අරමුණ:**  
> HelloDoc Clinic SaaS පද්ධතිය සඳහා **In-House Laboratory (`clinic-lab`)** module එක, Inventory (`clinic-inventory`), Billing/POS (`clinic-billing`), Doctor Consultation (`clinic-clinical`), සහ Lab Income & Outcome (P&L) සමඟ සම්බන්ධ කර **Phase-by-Phase** build කිරීමේ සම්පූර්ණ මාර්ගෝපදේශයයි.  
> **Phase 1 (Inventory Category Extension)** දැනටමත් **සම්පූර්ණ කර ඇත (Completed ✅)**.

---

## 1. සමස්ත පද්ධතියේ දළ සැලැස්ම (System Overview)

Clinic එක ඇතුළේ කරන Lab Tests (උදා: `Dengue NS1`, `FBC`, `FBS`, `UFR`) වල සම්පූර්ණ lifecycle එක පහත පරිදි වැඩ කරයි:

```mermaid
flowchart LR
    A["1. Stock Master<br/>(LAB_CONSUMABLE Items)"] -->|Attach Consumables<br/>at Buying Price| B["2. Lab Services Catalog<br/>(Test + Items + Additional Cost)"]
    B --> C["3. Order / POS Billing<br/>(Doctor Order or Walk-in)"]
    C -->|Create Lab Order<br/>Status: COMPLETED| D["4. Lab Orders & Patient History<br/>(Lab Orders + Patient Lab Tab)"]
    C -->|Auto Deduct Stock<br/>+ Stock Ledger SELL/LAB| A
    C -->|Record Test Cost<br/>Outcome| E["5. Lab P&L Reports<br/>(Income vs Outcome)"]
    F["Manual Lab Expenses<br/>(Salary, Service, Reagents)"] -->|Add Overheads| E
```

> [!NOTE]
> **Tech Stack & Codebase මතක තබා ගත යුතු කරුණු:**
> - **Backend:** NestJS (`apps/api/src/`) + PostgreSQL (Multi-tenant schema isolation).
> - **Database Migrations:** අලුත් tables සියල්ල `apps/api/tenant-migrations/` ඇතුළේ `__SCHEMA__.` prefix එක සමඟ සාදන්න (ඊළඟ file එක `017_clinic_lab.sql`). *Public `prisma` schema එකේ clinic tables හදන්න එපා.*
> - **Frontend:** React + TypeScript (`apps/web/src/`), React Hook Form + Zod, TanStack Query, Radix UI.
> - **Currency:** `LKR` (`NUMERIC(14,2)`).
> - **Scope Limits:** Packages/bundles නැත, external lab outsourcing නැත, per-test doctor/tech commission නැත (සරල in-house tests පමණි).

---

## 2. Phases සාරාංශය (Phase Roadmap)

| Phase | අංශය (Focus Area) | ප්‍රධාන වැඩ කොටස (Key Deliverables) | තත්ත්වය (Status) |
| :--- | :--- | :--- | :--- |
| **Phase 1** | `clinic-inventory` | Stock Master හි `category` (`MEDICINE` \| `LAB_CONSUMABLE`) + category-aware Measurement Types + Filter | ✅ **Completed** |
| **Phase 2** | `clinic-lab` (DB + Catalog) | `017_clinic_lab.sql` migration, `ClinicLabModule` setup, **Lab Services Catalog** API + UI (live cost & profit preview) | ✅ **Completed** |
| **Phase 3** | `clinic-billing` + `clinic-clinical` | POS හි **Lab Services** tab, Doctor Consultation Lab Order, Bill issue වෙද්දී auto `lab_orders` + **auto stock deduction** | ✅ **Completed** |
| **Phase 4** | `clinic-lab` + `clinic-patients` | **Lab Orders** history view (direct `COMPLETED` on POS billing — no pending queue or PDF) + **Patient History (`Lab History` tab)** | ✅ **Completed** |
| **Phase 5** | `clinic-lab` (Expenses & Summary) | **Lab Expenses & Summary** (`/lab/expenses` — Auto-calculated POS Lab Test Expenses, Income & Net Profit) | ✅ **Completed** |

---

## 3. Phase-by-Phase සවිස්තරාත්මක උපදෙස්

### Phase 1: Inventory Category Extension (`clinic-inventory`) — ✅ Completed

Stock Master එකේ item එකක් register කරද්දී එය **Medicine** එකක්ද නැත්නම් **Lab Consumable** (tubes, syringes, test kits, gloves, reagents) එකක්ද කියලා වෙන් කර හඳුනාගැනීමට පහත දේවල් දැනටමත් implement කර ඇත:
- [x] **Migration (`016_stock_item_category.sql`):** `__SCHEMA__.stock_items` table එකට `category` (`MEDICINE` | `LAB_CONSUMABLE`, default `MEDICINE`) column එක සහ index එක add කර ඇත.
- [x] **Backend (`clinic-inventory`):** `GET /clinic/inventory/stock-items?category=LAB_CONSUMABLE` filter එක සහ `POST`/`PATCH` DTO validation add කර ඇත.
- [x] **Frontend (`Stock Master`):**
  - Item Category selector (`Medicine` / `Lab Consumable`).
  - Category අනුව **Measurement Type** options වෙනස් වේ (`Lab Consumable` සඳහා `Pieces`, `Kits`, `Tests`, `Pairs`, `ml`, `Bottles`, `Boxes`, `Packs`, `Strips`, `Units`).
  - Stock Master table එකේ **Category** badge column එක සහ filter dropdown එක add කර ඇත.

---

### Phase 2: Database Design & Lab Services Catalog (`clinic-lab`)

#### A. Database Migration (`apps/api/tenant-migrations/017_clinic_lab.sql`)
`__SCHEMA__.` prefix එක සමඟ පහත tables 5 සාදන්න:

1. **`__SCHEMA__.lab_services` (Lab Services Catalog)**
   - `id` (UUID, PK), `service_code` (TEXT, UNIQUE — උදා: `LAB-001`), `name` (TEXT, NOT NULL — උදා: `Dengue NS1 Test`), `selling_price` (`NUMERIC(14,2)`), `active` (BOOLEAN, DEFAULT TRUE), `created_at`, `updated_at`, `created_by`.
2. **`__SCHEMA__.lab_service_items` (Test එකකට වැයවෙන Stock Items)**
   - `id` (UUID, PK), `lab_service_id` (UUID, FK → `lab_services` ON DELETE CASCADE), `stock_item_id` (UUID, FK → `stock_items`), `quantity` (`NUMERIC(14,2)` > 0), `unit_cost_snapshot` (`NUMERIC(14,2)` — item එකේ Buying Price එක).
3. **`__SCHEMA__.lab_service_additional_costs` (අමතර වියදම්)**
   - `id` (UUID, PK), `lab_service_id` (UUID, FK → `lab_services` ON DELETE CASCADE), `cost_type` (TEXT — CHECK IN `('MACHINE_USAGE', 'SAMPLE_HANDLING', 'REAGENT_BUFFER', 'ELECTRICITY_MISC', 'OTHER')`), `label` (TEXT, NULL), `amount` (`NUMERIC(14,2)` >= 0).
4. **`__SCHEMA__.lab_orders` (Patient Lab Orders & Results)**
   - `id` (UUID, PK), `order_number` (TEXT, UNIQUE — උදා: `LAB-ORD-0001`), `patient_id` (UUID, FK → `patients`), `invoice_id` (UUID, NULL, FK → `invoices`), `invoice_item_id` (UUID, NULL), `lab_service_id` (UUID, FK → `lab_services`), `service_name_snapshot` (TEXT), `selling_price` (`NUMERIC(14,2)`), `items_cost_total` (`NUMERIC(14,2)`), `additional_cost_total` (`NUMERIC(14,2)`), `total_cost` (`NUMERIC(14,2)`), `status` (TEXT — CHECK IN `('PENDING', 'COMPLETED')`, DEFAULT `'PENDING'`), `result_summary` (TEXT, NULL), `result_notes` (TEXT, NULL), `ordered_by` (UUID, NULL), `completed_by` (UUID, NULL), `ordered_at` (TIMESTAMPTZ, DEFAULT NOW()), `completed_at` (TIMESTAMPTZ, NULL).
5. **`__SCHEMA__.lab_expenses` (Manual Lab Overheads)**
   - `id` (UUID, PK), `expense_date` (DATE, NOT NULL), `expense_type` (TEXT — CHECK IN `('EQUIPMENT_MAINTENANCE', 'BULK_REAGENTS', 'STAFF_SALARY', 'WASTE_DISPOSAL', 'UTILITIES_OTHER')`), `title` (TEXT, NOT NULL), `vendor_name` (TEXT, NULL), `invoice_ref_no` (TEXT, NULL), `amount` (`NUMERIC(14,2)` >= 0), `payment_method` (TEXT — CHECK IN `('CASH', 'BANK_TRANSFER', 'CARD')`), `payment_status` (TEXT — CHECK IN `('PAID', 'PENDING')`), `notes` (TEXT, NULL), `created_at`, `updated_at`, `created_by`.
6. **Sequences & Invoice Update:**
   - `lab_sequences` (auto `LAB-001` / `LAB-ORD-0001` generate කිරීමට).
   - `invoice_items` table එකට `lab_service_id` (`UUID NULL REFERENCES __SCHEMA__.lab_services(id)`) add කරන්න (හෝ `item_type` constraint එකට `'LAB'` එකතු කරන්න).

#### B. Backend (`apps/api/src/clinic-lab/`)
- `ClinicLabModule`, `LabController` (`@Controller('clinic/lab')`), `LabService`, `dto/lab.dto.ts` සාදා `AppModule` එකේ register කරන්න.
- Endpoints:
  - `GET /clinic/lab/services` (search, activeOnly filters)
  - `POST /clinic/lab/services` (attached `items` සහ `additionalCosts` සමඟ create)
  - `PATCH /clinic/lab/services/:id` (update service, items, and additional costs)

#### C. Frontend — Lab Services Catalog (`/lab/services`)
- **Sidebar (`app-sidebar.tsx`):** අලුත් **Laboratory** menu group එකක් add කරන්න (`Lab Orders`, `Lab Services`, `Lab Expenses`, `Lab P&L Reports`).
- **Lab Service Form (Create / Edit):**
  - Basic Fields: `Service Code` (Auto/Manual), `Test Name`, `Selling Price (LKR)`.
  - **Attached Inventory Items:** `GET /clinic/inventory/stock-items?category=LAB_CONSUMABLE&activeOnly=true` වලින් items select කර `Quantity` දැමීමට picker එකක්.
  - **Additional Cost Lines:** **`+ Add Additional`** button එකෙන් `Cost Type` dropdown + optional `Label` + `Amount (LKR)` rows add කිරීමට.
  - **Live Cost & Margin Preview Card:**
    - `Items Cost` = `SUM(quantity × buyingPrice)`
    - `Additional Cost` = `SUM(additionalCost.amount)`
    - `Total Service Cost (Outcome)` = `Items Cost + Additional Cost`
    - `Estimated Profit` = `Selling Price - Total Service Cost`
    - *උදාහරණය (`Dengue NS1 Test`): Selling Price `Rs. 1,500` − (Items `Rs. 755` + Additional `Rs. 100`) = Estimated Profit `Rs. 645`.*

**Done Criteria (Phase 2):**
- `npm run tenants:migrate` run වී tables 5 හැදෙනවා.
- Lab Services Catalog එකෙන් `Dengue NS1 Test` එකක් `LAB_CONSUMABLE` items + additional cost දාලා save කළාම live cost & profit හරියට calculate වී table එකේ පෙන්වනවා.

---

### Phase 3: Billing, Stock Deduction & Doctor Order Integration (`clinic-billing`, `clinic-clinical`)

1. **POS / Invoice Screen Upgrade (`PosRegister.tsx`):**
   - දැනට තියෙන `Service` සහ `Stock Item` tabs ළඟට **`Lab Services`** tab එක add කරන්න.
   - `Lab Services` tab එකෙන් test එකක් select කළාම `LabService.sellingPrice` එකෙන් bill එකට add වෙනවා (`itemType = 'LAB'`, `labServiceId`).
   - *(සටහන: `Stock Item` tab එකේ `MEDICINE` සහ `LAB_CONSUMABLE` දෙකම standalone විදියට `sellingPrice` එකට විකුණන්න පුළුවන් — ඒක සාමාන්‍ය විදියටම වැඩ කරනවා.)*
2. **Doctor Consultation Order (`clinic-clinical`):**
   - Doctor consultation එකේදී patient ට අවශ්‍ය **Lab Tests** select කරලා order කරන්න පුළුවන් (ඒවා reception/POS billing එකට auto load වෙනවා).
3. **Invoice Issue / Pay කළාම Auto-Actions (Backend Transaction එකක් ඇතුළේ):**
   > [!WARNING]
   > **Database Transaction අනිවාර්යයි!**  
   > Invoice එක issue/complete කරද්දී හැම `LAB` item එකකටම පහත 3ම එකම transaction එකේ සිදුවිය යුතුය:
   1. **`lab_orders` Create:** `status = 'COMPLETED'` ලෙස කෙලින්ම order එක සාදන්න (`completed_at = NOW()`). එම අවස්ථාවේ `items_cost_total`, `additional_cost_total`, `total_cost` snapshot කර save කරන්න (Lab Outcome P&L සඳහා). Pending queue එකක් අවශ්‍ය නැත.
   2. **Auto Stock Deduction:** `lab_service_items` වල attach කර ඇති සියලුම `LAB_CONSUMABLE` items වල `stock_items.current_stock` එකෙන් `(item.quantity × billed_qty)` අඩු කරන්න.
   3. **Stock Ledger Auto-Entry:** `stock_ledger` එකට `SELL` / `LAB` debit record එකක් auto insert කරන්න (`Debit = consumed_qty`, `Balance = new current_stock`, `Reference = Invoice No / Order No`).

**Done Criteria (Phase 3):**
- POS එකෙන් `Dengue NS1 Test` (Rs. 1,500) එකක් bill කළ ගමන්:
  - `lab_orders` එකේ කෙලින්ම `COMPLETED` order එකක් හැදෙනවා.
  - Test එකට attach කරපු syringe/test kit stock එක inventory එකෙන් අඩු වී Stock Ledger එකේ record වෙනවා.

---

### Phase 4: Lab Orders History & Patient Lab History (`clinic-lab`, `clinic-patients`) — ✅ Completed

1. **Backend API (`clinic-lab`):**
   - `GET /clinic/lab/orders` — `patientId`, date range, සහ search (patient name / order no / test name) filters සමඟ completed lab orders return කරයි.
2. **Frontend — Lab Orders (`/lab/orders`):**
   - POS හරහා bill කළ සියලුම `COMPLETED` lab tests, revenue, සහ cost summary පෙන්වයි (Pending queue හෝ PDF report generation නැත).
3. **Frontend — Patient Profile (`Lab History` Tab):**
   - Patient කෙනෙක් Lab Service එකක් ගත්තම එය [patient-detail-page.tsx](file:///c:/Users/methm/Desktop/Desktop/PROJECTS/hellodoc/apps/web/src/pages/patient-detail-page.tsx) එකේ **`Lab History`** tab එකේ auto පෙන්වයි (Order No., Test Name, Invoice #, Price, Date, Status).

**Done Criteria (Phase 4):**
- POS එකෙන් bill කළ lab test එක `Lab Orders` page එකේ මෙන්ම Patient Profile එකේ `Lab History` tab එකේත් `COMPLETED` ලෙස පෙන්වනවා.

---

### Phase 5: Lab Expenses & Profit Summary (`clinic-lab`) — ✅ Completed

1. **Lab Expenses & Summary (`/lab/expenses`):**
   - **Auto-Calculated POS Test Expenses:** POS හරහා bill වූ `COMPLETED` lab tests වල **Items Cost** (`LAB_CONSUMABLE` buying prices) සහ **Additional Costs** auto එකතු කර පෙන්වයි (manual expenses හෝ staff salary toggle නැත).
   - **Summary KPI Cards:** Date range (`Today` / `This Month` / Custom) අනුව **Lab Income (Collected)**, **Total Test Expenses**, සහ **Net Lab Profit** (`Lab Income - Test Expenses`).
   - **Test-wise Breakdown Table:** එක් එක් Lab Test එක කී වතාවක් කළාද (`Tests Done`), Items Cost, Extra Cost, Total Expense, Revenue, සහ Profit.

---

## 4. Final End-to-End Verification Checklist

සම්පූර්ණ Lab Module එකම අවසන් කළ පසු පහත සියල්ල test කරන්න:
- [x] **Phase 1:** Stock Master හි `LAB_CONSUMABLE` item එකක් (`Pieces` / `Kits`) register කර GRN එකකින් stock add කළ හැකිද?
- [x] **Phase 2:** Lab Service එකක් සාදා `LAB_CONSUMABLE` items + `+ Additional` cost attach කළාම Estimated Profit නිවැරදිව පෙන්වනවාද?
- [x] **Phase 3:** POS එකේ `Lab Services` tab එකෙන් test එකක් bill කළාම `lab_orders` (`COMPLETED`) හැදී, consumable stock එක auto අඩු වී Stock Ledger update වෙනවාද?
- [x] **Phase 4:** Lab test එකක් ගත්තම `Lab Orders` page එකේ සහ Patient Profile එකේ `Lab History` tab එකේ පෙන්වනවාද?
- [x] **Phase 5:** POS එකෙන් bill කරපු Lab Tests වල Test Expenses, Lab Income, සහ Net Profit `Lab Expenses` page එකේ නිවැරදිව පෙන්වනවාද?
- [x] `npm run typecheck` (API සහ Web දෙකේම errors 0).
