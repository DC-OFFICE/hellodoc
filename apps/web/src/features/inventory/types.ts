export type Supplier = {
  id: string;
  name: string;
  mobileNumber: string;
  email: string | null;
  physicalAddress: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  billsCount?: number;
  totalBilled?: string;
  totalPaid?: string;
};

export type SupplierPayment = {
  id: string;
  supplierId: string;
  grnId: string | null;
  grnNumber: string | null;
  amount: string;
  paymentMethod: string;
  referenceNo: string | null;
  paidAt: string;
  createdBy: string;
};

export type SupplierPurchasedItem = {
  id: string;
  grnId: string;
  grnNumber: string;
  stockItemId: string;
  itemName: string;
  brandName: string;
  measurementType: string;
  quantity: number;
  buyingPrice: string;
  sellingPrice: string;
  lineTotal: string;
  purchasedAt: string;
};

export type SupplierBill = {
  id: string;
  grnNumber: string;
  totalAmount: string;
  notes: string | null;
  createdAt: string;
  itemsCount: number;
};

export type SupplierProfileResponse = {
  supplier: Supplier;
  payments: SupplierPayment[];
  purchasedItems: SupplierPurchasedItem[];
  bills: SupplierBill[];
};

export type StockBrand = {
  id: string;
  name: string;
  active: boolean;
  createdAt: string;
  createdBy: string;
  itemsCount?: number;
};

export type StockItem = {
  id: string;
  brandId: string;
  brandName: string;
  name: string;
  measurementType: string;
  buyingPrice: string;
  sellingPrice: string;
  currentStock: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

export const MEASUREMENT_TYPES = [
  'Tablets',
  'Capsules',
  'Bottles',
  'ml',
  'Strips',
  'Boxes',
  'Units',
] as const;

export const SUPPLIER_PAYMENT_METHODS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CARD_EXTERNAL', label: 'Card' },
  { value: 'CHEQUE', label: 'Cheque' },
] as const;

export type GrnSummary = {
  id: string;
  grnNumber: string;
  supplierId: string;
  supplierName: string;
  totalAmount: string;
  notes: string | null;
  itemsCount: number;
  createdAt: string;
  createdBy: string;
};

export type GrnItemDetail = {
  id: string;
  stockItemId: string;
  itemName: string;
  brandName: string;
  measurementType: string;
  quantity: number;
  buyingPrice: string;
  sellingPrice: string;
  lineTotal: string;
};

export type GrnDetailResponse = {
  grn: Omit<GrnSummary, 'itemsCount'>;
  items: GrnItemDetail[];
};

export type StockLedgerEntry = {
  id: string;
  stockItemId: string;
  itemName: string;
  brandName: string;
  measurementType: string;
  transactionDate: string;
  inOutType: 'GRN' | 'SELL';
  creditQty: number;
  debitQty: number;
  balanceAfter: number;
  referenceId: string;
  referenceNumber: string;
};
