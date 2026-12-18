# HR, Attendance & Payroll Module Plan (HelloDoc)

This document captures the finalized functional specification for the **Clinic HR, Daily Attendance & Automated Payroll** module in HelloDoc.

---

## 1. Predefined Employee Types (`EmployeeType`)

Before registering employees, clinic admins can define reusable employee/salary types:

| Field | Type / Values | Description |
| :--- | :--- | :--- |
| `name` | String | Type name (e.g., `Nurse`, `Receptionist`, `Lab Tech`, `Cleaner`) |
| `paymentType` | `MONTHLY` \| `HOURLY` \| `DAILY` | Default payment basis for this type |
| `baseAmount` | Decimal | Default basic salary, hourly rate, or daily rate |

---

## 2. Employee Registration (`Employee`)

Standalone employee records (not linked to system `User` or `Doctor` accounts):

| Field | Type / Values | Description |
| :--- | :--- | :--- |
| `employeeCode` | String (Unique) | Employee ID (e.g., `EMP-001` — auto-generated) |
| `name` | String | Full Name |
| `phone` | String | Contact Number |
| `nic` | String *(Optional)* | National ID |
| `employeeTypeId` | Relation (`EmployeeType`) | Selected predefined employee type |
| `paymentType` | `MONTHLY` \| `HOURLY` \| `DAILY` | Auto-filled from `EmployeeType`, editable during registration |
| `basicSalary` | Decimal | Basic salary / hourly rate / daily rate (auto-filled from `EmployeeType`, editable during registration) |
| `sickLeaveQuota` | Integer (Dropdown) | Annual sick leave quota (e.g., `1 - 20`) |
| `casualLeaveQuota` | Integer (Dropdown) | Annual casual leave quota (e.g., `1 - 20`) |
| `annualLeaveQuota` | Integer (Dropdown) | Annual leave quota (e.g., `1 - 20`) |
| `joinedDate` | Date | Date joined |
| `status` | `ACTIVE` \| `RESIGNED` | Employment status |

---

## 3. Daily Attendance (`Attendance`)

One attendance record per employee per date (`(employeeId, date)` unique constraint):

| Field | Type / Values | Description |
| :--- | :--- | :--- |
| `employeeId` | Relation (`Employee`) | Employee reference |
| `date` | Date | Attendance date |
| `status` | `PRESENT` \| `HALF_DAY` \| `ON_LEAVE` \| `ABSENT` | Daily attendance status |
| `leaveType` | `SICK` \| `CASUAL` \| `ANNUAL` \| `NO_PAY` *(Nullable)* | Required when `status` is `ON_LEAVE` or `HALF_DAY` (leave) |
| `checkIn` | Time / DateTime *(Nullable)* | Check-in time |
| `checkOut` | Time / DateTime *(Nullable)* | Check-out time (used to auto-calculate worked duration / hours) |

### Attendance Rules
1. When marking `ON_LEAVE` (`SICK`, `CASUAL`, or `ANNUAL`), the UI displays the employee's **Remaining Leave Balance** for the current year.
2. A `HALF_DAY` leave deducts **`0.5`** from the corresponding leave balance.
3. If the remaining leave balance for the selected leave type is **`0`**, the system shows a warning prompting the user to mark it as **`NO_PAY`**.
4. When `checkIn` and `checkOut` are provided, **worked duration (hours)** is automatically calculated.

---

## 4. Automated Salary Calculation (`Payslip`)

### Calculation Formulas by `paymentType`

Because leave quotas are enforced at attendance-marking time (overflow leaves are marked as `NO_PAY`), payroll calculation only needs to read `Employee` and `Attendance` records within the selected pay period (`startDate` → `endDate`):

#### A. `MONTHLY` Employee
* **Paid Leaves (`SICK`, `CASUAL`, `ANNUAL`):** `0` deduction.
* **Unpaid Days (`noPayDays`):**
  * `ABSENT` = `1.0` day
  * `ON_LEAVE` with `leaveType = NO_PAY` = `1.0` day
  * `HALF_DAY` with `leaveType = NO_PAY` = `0.5` day
* **Daily Rate:** `basicSalary / 30`
* **Deduction:** `unpaidDays × dailyRate`
* **Net Salary:** `basicSalary - deduction`

#### B. `HOURLY` Employee
* Sum `(checkOut - checkIn)` in hours across all attended records in the period → `totalWorkedHours`.
* **Net Salary:** `totalWorkedHours × basicSalary` *(where `basicSalary` is the hourly rate)*.

#### C. `DAILY` Employee
* Count attended days in the period: `PRESENT` (`1.0`) + worked `HALF_DAY` (`0.5`) → `workedDays`.
* **Net Salary:** `workedDays × basicSalary` *(where `basicSalary` is the daily rate)*.

### Payroll Workflow (On-Demand Preview → Save Snapshot)
1. **Select Duration:** Choose `Start Date` → `End Date` (e.g., 1st to 31st of a month) and click **Calculate**.
2. **Auto Preview Table:** System reads all `ACTIVE` employees and their attendance for the period, displaying:
   * `Employee Name | Type | Payment Basis | Basic / Rate | Worked Days / Hours | Sick / Casual / Annual Used | No-Pay Days | Net Salary`
3. **Confirm & Save (`Payslip`):** Clicking **Save / Mark as Paid** stores an immutable `Payslip` snapshot (`DRAFT` → `PAID`) so future salary changes do not alter historical records.

---

## 5. UI Screens

1. **Employee Types**
   * Manage predefined types (`name`, `paymentType`, `baseAmount`) — Create, Edit, Delete.
2. **Employees**
   * Register & edit employees (with leave quota dropdowns and auto-filled/editable `paymentType` & `basicSalary`).
   * Employee list with status filter and remaining leave balance summary (`Sick`, `Casual`, `Annual`).
3. **Daily Attendance**
   * Date picker + list of all `ACTIVE` employees.
   * Quick-mark `Present`, `Half Day`, `On Leave` (`Sick`, `Casual`, `Annual`, `No-Pay`), `Absent` + `Check-In / Check-Out` times.
   * Live remaining leave balance display and `0`-balance `NO_PAY` warning.
4. **Payroll / Salaries**
   * Duration selector (`Start Date` → `End Date`), **Calculate** preview table, and **Save / Mark as Paid** (`Payslip` history).
