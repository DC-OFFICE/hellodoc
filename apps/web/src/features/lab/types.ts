export type LabAdditionalCostType =
  | 'MACHINE_USAGE'
  | 'SAMPLE_HANDLING'
  | 'REAGENT_BUFFER'
  | 'ELECTRICITY_MISC'
  | 'OTHER';

export const LAB_ADDITIONAL_COST_TYPES: { value: LabAdditionalCostType; label: string }[] = [
  { value: 'MACHINE_USAGE', label: 'Machine Usage' },
  { value: 'SAMPLE_HANDLING', label: 'Sample Handling' },
  { value: 'REAGENT_BUFFER', label: 'Reagent / Buffer' },
  { value: 'ELECTRICITY_MISC', label: 'Electricity / Misc' },
  { value: 'OTHER', label: 'Other' },
];

export type LabServiceItem = {
  id: string;
  stockItemId: string | null;
  templateItemName?: string | null;
  isLinked?: boolean;
  itemName: string;
  brandName: string;
  measurementType: string;
  quantity: number;
  sellableStock?: number | null;
  unitBuyingPrice: string;
  lineCost: string;
};

export type LabConsumableShortage = {
  stockItemId: string;
  itemName: string;
  available: number;
  required: number;
  measurementType: string;
};

export type LabServiceAdditionalCost = {
  id: string;
  costType: LabAdditionalCostType;
  label: string | null;
  amount: string;
};

export type LabService = {
  id: string;
  serviceCode: string;
  name: string;
  sellingPrice: string;
  active: boolean;
  sourceTemplateId?: string | null;
  isCustomized?: boolean;
  unlinkedItemsCount?: number;
  consumablesInStock?: boolean;
  insufficientConsumables?: LabConsumableShortage[];
  items: LabServiceItem[];
  additionalCosts: LabServiceAdditionalCost[];
  itemsCost: string;
  additionalCostTotal: string;
  totalServiceCost: string;
  estimatedProfit: string;
  createdAt: string;
  updatedAt: string;
};

export type LabOrderStatus = 'PENDING' | 'COMPLETED';

export type LabOrder = {
  id: string;
  orderNumber: string;
  patientId: string;
  patientName: string;
  patientNumber: string;
  patientPhone: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  labServiceId: string;
  serviceCode: string;
  serviceName: string;
  sellingPrice: string;
  itemsCostTotal: string;
  additionalCostTotal: string;
  totalCost: string;
  status: LabOrderStatus;
  resultSummary: string | null;
  resultNotes: string | null;
  orderedAt: string;
  completedAt: string | null;
};

export type LabClinicInfo = {
  displayName: string;
  address: string;
  contact: string;
};

export type LabOrdersResponse = {
  clinic: LabClinicInfo;
  items: LabOrder[];
};

export type LabExpenseType =
  | 'EQUIPMENT_MAINTENANCE'
  | 'BULK_REAGENTS'
  | 'STAFF_SALARY'
  | 'WASTE_DISPOSAL'
  | 'UTILITIES_OTHER';

export const LAB_EXPENSE_TYPES: { value: LabExpenseType; label: string }[] = [
  { value: 'EQUIPMENT_MAINTENANCE', label: 'Equipment Maintenance' },
  { value: 'BULK_REAGENTS', label: 'Bulk Reagents' },
  { value: 'STAFF_SALARY', label: 'Staff Salary' },
  { value: 'WASTE_DISPOSAL', label: 'Waste Disposal' },
  { value: 'UTILITIES_OTHER', label: 'Utilities / Other' },
];

export type LabExpensePaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CARD';

export const LAB_EXPENSE_PAYMENT_METHODS: { value: LabExpensePaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CARD', label: 'Card' },
];

export type LabExpensePaymentStatus = 'PAID' | 'PENDING';

export type LabExpense = {
  id: string;
  expenseDate: string;
  expenseType: LabExpenseType;
  title: string;
  vendorName: string | null;
  invoiceRefNo: string | null;
  amount: string;
  paymentMethod: LabExpensePaymentMethod;
  paymentStatus: LabExpensePaymentStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LabPnlReport = {
  range: {
    from: string;
    to: string;
    includeStaffSalary: boolean;
  };
  summary: {
    testsCount: number;
    collectedIncome: string;
    billedRevenue: string;
    autoItemsCost: string;
    autoAdditionalCost: string;
    autoTestOutcome: string;
    staffSalaryExpenses: string;
    otherManualExpenses: string;
    manualExpensesTotal: string;
    totalOutcome: string;
    netProfit: string;
  };
  testBreakdown: Array<{
    labServiceId: string;
    serviceCode: string;
    serviceName: string;
    volume: number;
    revenue: string;
    itemsCost: string;
    additionalCost: string;
    totalCost: string;
    profit: string;
  }>;
  expenseBreakdown: Array<{
    expenseType: LabExpenseType;
    count: number;
    totalAmount: string;
  }>;
};
