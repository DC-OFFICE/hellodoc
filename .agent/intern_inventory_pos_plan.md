# Clinic Inventory, GRN, Stock Ledger & POS Integration — Intern Development Plan

> [!IMPORTANT]
> **වැදගත්ම දේ (Deadline & Priority):**  
> මේ සම්පූර්ණ Module එකම **ලබන සතියේ අඟහරුවාදා (December 15) හවස** වෙද්දී develop කරලා, test කරලා, submit කරන්න ඕනේ. ඔයාට මේකට තියෙන්නේ **සඳුදා (Dec 14) සහ අඟහරුවාදා (Dec 15) යන දවස් 2 විතරයි**.  
> ඒ නිසා පහළ තියෙන **Phases** පිළිවෙළට, වෙලාව නාස්ති නොකර, හැම checkpoint එකකදීම progress එක update කරමින් වැඩ කරන්න.

---

## 1. සමස්ත පද්ධතියේ දළ සැලැස්ම (System Overview)

මේ Clinic SaaS system එකේ (Multi-tenant architecture) අපි අලුතින් හදන්නේ **Inventory & Supplier Management** පද්ධතියක් සහ දැනට තියෙන **POS (Billing)** එකට Stock විකුණන්න පුළුවන් විදියට upgrade කිරීමයි.

```mermaid
flowchart LR
    A["1. Brand & Stock Master<br/>(Initial Stock = 0)"] --> B["2. Supplier Management<br/>(Register + Profile)"]
    B --> C["3. GRN<br/>(Stock In + Editable Price)"]
    C -->|Auto Credit / QTY In| D["4. Stock Ledger<br/>(Automated History)"]
    C -->|Increases Stock| A
    A --> E["5. POS (Services + Stock)<br/>(Sell Items)"]
    E -->|Auto Debit / QTY Out| D
    E -->|Decreases Stock| A
    C -->|Bills & Items| B
```

> [!NOTE]
> **Tech Stack & Codebase මතක තබා ගත යුතු කරුණු:**
> - **Backend:** NestJS (`apps/api/src/`) + PostgreSQL (Multi-tenant schema isolation).
> - **Database Migrations:** අලුත් tables හදන්නේ `apps/api/tenant-migrations/` ඇතුළේ `__SCHEMA__.` prefix එක පාවිච්චි කරලා (උදා: `012_inventory_suppliers.sql`). *සාමාන්‍ය `prisma` public schema එකේ clinic tables හදන්න එපා!*
> - **Frontend:** React + TypeScript (`apps/web/src/features/`), React Hook Form + Zod, TanStack Query, TanStack Table, Radix UI Dialog/Components.
> - **Existing POS:** `apps/api/src/clinic-billing/` සහ `apps/web/src/features/billing/`.
> - **Currency:** `LKR` (`NUMERIC(14,2)`).

---

## 2. කාලසටහන සහ ඉලක්ක (2-Day Strict Timeline)

අපිට තියෙන්නේ **දවස් 2ක් (පැය ~16ක්)** නිසා එක phase එකක හිරවෙලා ඉන්න බැහැ. හිරවුණොත් **විනාඩි 20කට වඩා තනියම try නොකර** ඉක්මනට අහන්න.

| දිනය | වෙලාව | සම්පූර්ණ කළ යුතු Phase එක | Checkpoint / Review |
| :--- | :--- | :--- | :--- |
| **සඳුදා (Dec 14)** | උදේ (9:00 – 12:30) | **Phase 1:** Database Tables (Tenant Migration) + Backend Base Setup | දවල් 12:30ට DB tables & migration test පෙන්වන්න |
| **සඳුදා (Dec 14)** | හවස (1:30 – 5:30) | **Phase 2:** Supplier Management + Brand & Stock Master Manager (API + UI) | හවස 5:30ට Supplier Dialog, Profile & Stock Master 0 stock demo කරන්න |
| **අඟහරුවාදා (Dec 15)** | උදේ (9:00 – 12:30) | **Phase 3:** GRN + Automated Stock Ledger (API + UI) | දවල් 12:30ට GRN දාලා Stock වැඩි වෙන හැටි & Ledger auto-update වෙන හැටි පෙන්වන්න |
| **අඟහරුවාදා (Dec 15)** | හවස (1:30 – 4:30) | **Phase 4:** POS Upgrade (Services + Stock Sell) & Ledger Auto-Debit | හවස 4:30ට End-to-End Flow එක Demo කරන්න |
| **අඟහරුවාදා (Dec 15)** | හවස (4:30 – 5:30) | **Phase 5:** Full Testing, Bug Fixes & Code Cleanup | **Final Handover (Deadline)** |

---

## 3. Phase-by-Phase සවිස්තරාත්මක උපදෙස්

### Phase 1: Database Design & Tenant Migration (සඳුදා උදේ)

දැනට `apps/api/tenant-migrations/` වල තියෙන `009_billing.sql` වගේ අලුත් SQL migration file එකක් හදන්න (උදා: `012_inventory_suppliers.sql`). හැම table එකක්ම `__SCHEMA__.` යටතේ හදන්න.

**අවශ්‍ය Tables:**
1. `__SCHEMA__.suppliers`
   - `id` (UUID, PK), `name` (TEXT, NOT NULL), `mobile_number` (TEXT, NOT NULL), `email` (TEXT, NULL), `physical_address` (TEXT, NULL), `created_at`, `updated_at`, `created_by`.
2. `__SCHEMA__.stock_brands`
   - `id` (UUID, PK), `name` (TEXT, NOT NULL, UNIQUE), `created_at`, `created_by`.
3. `__SCHEMA__.stock_items` (Stock Master)
   - `id` (UUID, PK), `brand_id` (UUID, FK -> `stock_brands`), `name` (TEXT, NOT NULL), `measurement_type` (TEXT, NOT NULL — උදා: `Tablets`, `Bottles`, `ml`, `Strips`, `Boxes`), `buying_price` (`NUMERIC(14,2)`), `selling_price` (`NUMERIC(14,2)`), `current_stock` (`INTEGER` / `NUMERIC(14,2)`, **DEFAULT 0**), `active` (BOOLEAN, DEFAULT TRUE), `created_at`, `updated_at`.
4. `__SCHEMA__.grns` (GRN Header)
   - `id` (UUID, PK), `grn_number` (TEXT, UNIQUE), `supplier_id` (UUID, FK -> `suppliers`), `total_amount` (`NUMERIC(14,2)`), `notes` (TEXT, NULL), `created_at`, `created_by`.
5. `__SCHEMA__.grn_items` (GRN Line Items)
   - `id` (UUID, PK), `grn_id` (UUID, FK -> `grns`), `stock_item_id` (UUID, FK -> `stock_items`), `quantity` (INTEGER / NUMERIC > 0), `buying_price` (`NUMERIC(14,2)`), `selling_price` (`NUMERIC(14,2)`), `line_total` (`NUMERIC(14,2)`).
6. `__SCHEMA__.supplier_payments` (Supplier Profile එකේ Payment History පෙන්වන්න)
   - `id` (UUID, PK), `supplier_id` (UUID, FK -> `suppliers`), `grn_id` (UUID, NULL, FK -> `grns`), `amount` (`NUMERIC(14,2)`), `payment_method` (TEXT), `reference_no` (TEXT, NULL), `paid_at` (TIMESTAMPTZ), `created_by`.
7. `__SCHEMA__.stock_ledger` (Automated Stock Ledger)
   - `id` (UUID, PK), `stock_item_id` (UUID, FK -> `stock_items`), `transaction_date` (TIMESTAMPTZ, DEFAULT NOW()), `in_out_type` (`TEXT` — CHECK IN `('GRN', 'SELL')`), `credit_qty` (NUMERIC/INTEGER, DEFAULT 0), `debit_qty` (NUMERIC/INTEGER, DEFAULT 0), `balance_after` (NUMERIC/INTEGER), `reference_id` (UUID — `grn_id` හෝ `invoice_id`), `reference_number` (TEXT — GRN No හෝ Invoice No).
8. **POS Table Update (`invoice_items`):**
   - දැනට `invoice_items` table එකේ තියෙන්නේ `service_id` විතරයි. ඒකට `item_type` (`'SERVICE'` හෝ `'STOCK'`, DEFAULT `'SERVICE'`) සහ `stock_item_id` (`UUID NULL REFERENCES __SCHEMA__.stock_items(id)`) columns දෙක add කරන්න.

**Done Criteria (Phase 1):**
- Migration script එක run කරලා (`tenants:migrate`), database එකේ tables ටික හරියට හැදිලා තියෙනවාද කියලා verify කරන්න.

---

### Phase 2: Supplier Management & Stock Master Manager (සඳුදා හවස)

#### A. Supplier Management
1. **Supplier Registration (Dialog / Modal එකක් විදියට):**
   - Table එක උඩ `"Add Supplier"` button එක click කළාම **Dialog** එකක් open වෙන්න ඕනේ.
   - Fields:
     - `Name` (**Required** — නැත්නම් save වෙන්න බැහැ)
     - `Mobile Number` (**Required** — නැත්නම් save වෙන්න බැහැ)
     - `Email Address` (Optional, valid email format check)
     - `Physical Address` (Optional)
2. **Supplier Table & Profile Page:**
   - Table එකේ register කරපු suppliers ලා list වෙන්න ඕනේ.
   - ඕනෑම supplier කෙනෙක්ගේ row එක උඩ **click කළාම**, එයාගේ **Supplier Profile Page** (`/suppliers/:id`) එකට navigate වෙන්න ඕනේ.
   - **Supplier Profile Page එකේ තියෙන්න ඕනේ Tabs / Sections 3:**
     1. **Payment History:** Supplier ට කරපු payments විස්තර (Date, Reference/Bill No, Method, Amount) + අලුත් payment එකක් record කරන්න පුළුවන් පොඩි button/dialog එකක්.
     2. **Purchased Medicine / Stock Items:** මේ supplier ගෙන් GRN හරහා ගත්ත බෙහෙත්/stock items ලැයිස්තුව (Item Name, Brand, Qty, Buying Price, Date).
     3. **Bills / GRN Details:** Supplier ගෙන් ආපු GRN bills ලැයිස්තුව (GRN No, Date, Total Amount, Items count).
   - මේ history ඔක්කොම database එකේ හරියට maintain වෙන්න ඕනේ.

#### B. Stock Master Manager
1. **Brand Registration:**
   - Stock item එකක් register කරද්දී **Brand** එක select කරන්න තියෙන්න ඕනේ. ඒ වගේම අලුත් **Brand** register කරගන්න පුළුවන් වෙන්න ඕනේ (වෙනම Brand modal/input එකකින් හෝ Stock Master page එකේම `"Add Brand"` button එකකින්).
2. **Stock Item Registration:**
   - Fields:
     - `Brand` (Select from registered brands)
     - `Item Name`
     - `Measurement Type` (Dropdown/Select — e.g., `Tablets`, `Capsules`, `Bottles`, `ml`, `Strips`, `Boxes`, `Units`)
     - `Buying Price` (LKR)
     - `Selling Price` (LKR)
3. **Stock Master Table:**
   - Item එක register කළ ගමන් table එකේ පෙන්වන්න ඕනේ.
   - Table එකේ **`Stock Amount`** (Current Stock) column එක මුලින්ම **`0`** විදියට පෙන්වන්න ඕනේ (මොකද තාම GRN එකක් දාලා නැති නිසා).

**Done Criteria (Phase 2):**
- Supplier කෙනෙක් Dialog එකෙන් register කරලා, table එකේ click කරලා Profile page එක open වෙනවා.
- Brand එකක් register කරලා Stock Item එකක් දැම්මම Table එකේ Stock Amount = `0` ලෙස පෙන්වනවා.

---

### Phase 3: GRN & Automated Stock Ledger (අඟහරුවාදා උදේ)

#### A. GRN (Good Received Note)
1. **Create GRN Form:**
   - **Supplier** select කරගන්න පුළුවන් (Dropdown / Searchable select).
   - **Stock Items** එකක් හෝ කිහිපයක් select කරලා list එකට add කරගන්න පුළුවන්.
   - Select කරපු හැම item එකකටම **`Qty`** (Quantity) type කරන්න පුළුවන්.
   - **Auto-fill + Editable Prices:** Item එක select කළ ගමන්, Stock Master Manager එකේ අපි set කරපු **`Buying Price`** සහ **`Selling Price`** auto-fill වෙන්න ඕනේ. **නමුත් ඒ price දෙකම edit කරන්න පුළුවන් වෙන්න ඕනේ** (මොකද කාලෙන් කාලෙට මිල ගණන් වෙනස් වෙන්න පුළුවන් නිසා!).
   - GRN save කරද්දී edited prices තියෙනවා නම් ඒ අලුත් prices `grn_items` වල save වෙන්න ඕනේ (සහ අවශ්‍ය නම් Stock Master එකේ latest buying/selling price update කරන්න).
2. **GRN Save කළාට පස්සේ සිදුවිය යුතු දේවල් (Database Transaction එකක් ඇතුළේ කරන්න!):**
   - **GRN History:** GRN record එක save වෙලා GRN History table එකේ පෙන්වන්න ඕනේ (ඒ වගේම Supplier Profile එකේ Bills & Items වලත් auto පෙන්වන්න ඕනේ).
   - **Stock Master Update:** `stock_items.current_stock` එකට GRN එකේ `qty` එක එකතු වෙලා, Stock Master Manager table එකේ `Stock Amount` column එකේ අලුත් ප්‍රමාණය පෙන්වන්න ඕනේ.
   - **Stock Ledger Auto-Entry:** හැම GRN item එකකටම `stock_ledger` table එකට **`IN (GRN)`** record එකක් වැටෙන්න ඕනේ (`Credit (QTY In)` = GRN Qty, `Debit (QTY Out)` = 0, `Balance` = කලින් balance + Qty).

#### B. Stock Ledger (100% Automated)
- මේ page එකේ user ට manual data add/edit කරන්න බැහැ — **සම්පූර්ණයෙන්ම automate** වෙන්න ඕනේ.
- **Table Columns (නිවැරදි පිළිවෙළට):**
  1. `Date`
  2. `Item Name`
  3. `Measurement Type`
  4. `In/Out Type` (`GRN` හෝ `Sell`)
  5. `Credit (QTY In)`
  6. `Debit (QTY Out)`
  7. `Balance`
- Filters: Item එක අනුව, Date range අනුව හෝ Type (`GRN` / `Sell`) අනුව filter කරන්න පුළුවන් නම් ගොඩක් හොඳයි.

> [!WARNING]
> **Database Transaction අනිවාර්යයි!**  
> GRN එක save කරද්දී `grns`, `grn_items`, `stock_items` (stock update), සහ `stock_ledger` යන tables 4ම එකම PostgreSQL transaction (`BEGIN ... COMMIT`) එකක් ඇතුළේ update කරන්න. නැත්නම් එකක් fail වෙලා stock balance අවුල් වෙන්න පුළුවන්.

**Done Criteria (Phase 3):**
- Item එකකට GRN එකක් Qty 50ක් දැම්මම:
  - GRN History එකේ පෙන්වනවා.
  - Supplier Profile එකේ Bill එක සහ Item එක පෙන්වනවා.
  - Stock Master table එකේ Stock Amount එක `0` සිට `50` වෙනවා.
  - Stock Ledger එකේ `GRN | Credit: 50 | Debit: 0 | Balance: 50` ලෙස auto වැටෙනවා.

---

### Phase 4: POS Upgrade — Services + Stock Sales (අඟහරුවාදා හවස)

දැනට තියෙන POS (`clinic-billing` / `features/billing`) එකේ sell කරන්න පුළුවන් **Services** විතරයි. අපි ඒකට **Stock Items** එකතු කරලා **Services + Stocks දෙකම එකම bill එකකින්** sell කරන්න පුළුවන් විදියට හදන්න ඕනේ.

1. **POS UI Update (`apps/web/src/features/billing/`):**
   - Invoice එකට item එකක් add කරද්දී **Service** එකක්ද නැත්නම් **Stock Item** එකක්ද කියලා select කරන්න option එකක් දෙන්න (Tab එකක් හෝ Toggle/Search dropdown එකක්).
   - Stock Item එකක් select කරද්දී:
     - එම item එකේ `Selling Price` එක auto-fill වෙන්න ඕනේ.
     - දැනට තියෙන **Available Stock** එක පෙන්වන්න ඕනේ.
     - Available Stock එක `0` නම් හෝ ඉල්ලන `Qty` එක available stock එකට වඩා වැඩි නම් add/sell කරන්න දෙන්න එපා (Error message එකක් පෙන්වන්න).
2. **POS Backend Update (`apps/api/src/clinic-billing/`):**
   - Invoice items වල `item_type = 'STOCK'` සහ `stock_item_id` handle කරන්න.
   - Invoice එක **Issue / Pay** කරන වෙලාවේ (Database Transaction එකක් ඇතුළේ):
     1. Available stock තියෙනවාද කියලා backend එකෙනුත් re-check කරන්න (`current_stock >= qty`).
     2. `stock_items.current_stock` එකෙන් `qty` අඩු කරන්න.
     3. `stock_ledger` table එකට **`SELL`** entry එකක් auto insert කරන්න:
        - `In/Out Type` = `Sell`
        - `Credit (QTY In)` = `0`
        - `Debit (QTY Out)` = `qty`
        - `Balance` = `new current_stock`
   - *(සටහන: Service items වලට stock deduction හෝ stock ledger entry වැටෙන්නේ නැහැ!)*

**Done Criteria (Phase 4):**
- එකම POS bill එකේ Consultation (Service) + Medicine 10 tablets (Stock) දෙකම add කරලා bill එක issue කරන්න පුළුවන්.
- Bill එක issue කළ ගමන් Stock Master එකේ stock එක 50 සිට 40ට අඩු වෙලා, Stock Ledger එකේ `Sell | Credit: 0 | Debit: 10 | Balance: 40` ලෙස auto වැටෙනවා.

---

### Phase 5: End-to-End Testing & Final Checklist (අඟහරුවාදා හවස 4:30 – 5:30)

Submit කරන්න කලින් මේ ටික අනිවාර්යයෙන්ම test කරන්න:
- [ ] `npm run typecheck` (API සහ Web දෙකේම errors 0 වෙන්න ඕනේ).
- [ ] Supplier Dialog validation: Name හෝ Mobile නැතිව submit කළොත් error පෙන්වනවාද?
- [ ] Supplier Profile: Click කළාම Payment history, Purchased items, GRN bills තුනම හරියට load වෙනවාද?
- [ ] Stock Master: අලුත් item එකක් register කළාම Stock Amount `0` ද?
- [ ] GRN: Buying/Selling price edit කරලා save කළ හැකිද? Save කළ පසු Stock Master + Stock Ledger + GRN History update වෙනවාද?
- [ ] POS: Services + Stock දෙකම එකට sell කළ හැකිද? Stock මදි නම් sell කිරීම block කරනවාද?
- [ ] Stock Ledger: In (`GRN`) සහ Out (`Sell`) වලදී `Balance` එක ගණිතමය වශයෙන් 100% නිවැරදිද?

---

## 4. Intern සඳහා වැදගත් උපදෙස් (Rules for Success)
1. **නොදැන ඉන්න දේවල් අනුමාන කරන්න එපා:** දැනට තියෙන `clinic-billing` සහ `patients` modules වල code style එක බලලා ඒ විදියටම ලියන්න.
2. **විනාඩි 20 නීතිය:** මොකක් හරි bug එකක විනාඩි 20කට වඩා හිරවුණොත්, වෙලාව නාස්ති නොකර වහාම මගෙන් අහන්න. අපිට තියෙන්නේ දවස් 2යි!
3. **Commit frequently:** හැම Phase එකක්ම ඉවර වුණ ගමන් git commit එකක් දාලා තියන්න.
