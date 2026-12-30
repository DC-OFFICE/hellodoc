import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Building2,
  CreditCard,
  Download,
  History,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  RecordSupplierPaymentDialog,
  type PayGrnTarget,
} from '@/features/inventory/components/record-supplier-payment-dialog';
import { FinanceAccountSelect } from '@/features/finance/finance-account-select';
import { useFinanceAccounts, useInvalidateFinanceAccounts } from '@/features/finance/finance-api';
import { useClientPagination } from '@/features/inventory/hooks/use-pagination';
import {
  SUPPLIER_PAYMENT_METHODS,
  type Supplier,
  type SupplierCashbookOutstandingResponse,
  type SupplierCashbookPaymentsResponse,
} from '@/features/inventory/types';
import { SuppliersPage } from '@/pages/suppliers-page';
import { clinicTodayIso } from '@/features/sessions/utils/session-formatters';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { formatCompactMoney } from '@/lib/utils';

function formatMoney(value: string | number) {
  return Number(value || 0).toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

function formatMethodLabel(method: string) {
  const found = SUPPLIER_PAYMENT_METHODS.find((m) => m.value === method);
  if (found) return found.label;
  if (method === 'CARD_EXTERNAL') return 'Card';
  return method;
}

type SupplierManagementTab = 'suppliers' | 'outstanding' | 'make-payment' | 'history';

export function SupplierCashbookPage({
  defaultTab = 'suppliers',
}: {
  defaultTab?: SupplierManagementTab;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: accountsData } = useFinanceAccounts();
  const invalidateAccounts = useInvalidateFinanceAccounts();
  const today = useMemo(() => clinicTodayIso(), []);

  const [activeTab, setActiveTab] = useState<SupplierManagementTab>(defaultTab);

  useEffect(() => {
    setActiveTab(defaultTab);
  }, [defaultTab]);

  // Outstanding tab state
  const [outstandingView, setOutstandingView] = useState<'unpaid_grns' | 'by_supplier'>(
    'unpaid_grns',
  );
  const [outstandingSearch, setOutstandingSearch] = useState('');
  const [payGrnTarget, setPayGrnTarget] = useState<PayGrnTarget | null>(null);
  const [paySupplierId, setPaySupplierId] = useState<string>('');
  const [payDialogOpen, setPayDialogOpen] = useState(false);

  // Make Payment tab state
  const [mpSupplierId, setMpSupplierId] = useState<string>('');
  const [mpSelectedGrnIds, setMpSelectedGrnIds] = useState<string[]>([]);
  const [mpLines, setMpLines] = useState([
    { paymentMethod: 'CASH', amount: '', referenceNo: '', accountId: '' },
  ]);
  const [mpNotes, setMpNotes] = useState('');
  const [mpSubmitting, setMpSubmitting] = useState(false);

  // Payment History tab state
  const [historySearch, setHistorySearch] = useState('');
  const [historySupplierId, setHistorySupplierId] = useState('ALL');
  const [historyMethod, setHistoryMethod] = useState('ALL');
  const [historyFrom, setHistoryFrom] = useState(today);
  const [historyTo, setHistoryTo] = useState(today);

  const {
    data: outstandingData,
    isLoading: outstandingLoading,
    error: outstandingError,
  } = useQuery({
    queryKey: ['supplier-cashbook-outstanding', outstandingSearch],
    queryFn: () => {
      const qs = outstandingSearch.trim()
        ? `?search=${encodeURIComponent(outstandingSearch.trim())}`
        : '';
      return api<SupplierCashbookOutstandingResponse>(
        `/clinic/inventory/supplier-cashbook/outstanding${qs}`,
      );
    },
  });

  const {
    data: paymentsData,
    isLoading: paymentsLoading,
    error: paymentsError,
  } = useQuery({
    queryKey: [
      'supplier-cashbook-payments',
      historySearch,
      historySupplierId,
      historyMethod,
      historyFrom,
      historyTo,
    ],
    queryFn: () => {
      const params = new URLSearchParams();
      if (historySearch.trim()) params.set('search', historySearch.trim());
      if (historySupplierId !== 'ALL') params.set('supplierId', historySupplierId);
      if (historyMethod !== 'ALL') params.set('paymentMethod', historyMethod);
      if (historyFrom) params.set('from', historyFrom);
      if (historyTo) params.set('to', historyTo);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return api<SupplierCashbookPaymentsResponse>(
        `/clinic/inventory/supplier-cashbook/payments${qs}`,
      );
    },
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['inventory-suppliers'],
    queryFn: () => api<{ items: Supplier[] }>('/clinic/inventory/suppliers'),
  });

  const suppliers = suppliersData?.items ?? [];
  const unpaidGrns = outstandingData?.unpaidGrns ?? [];
  const bySupplier = outstandingData?.bySupplier ?? [];
  const historyItems = paymentsData?.items ?? [];

  const unpaidGrnsPager = useClientPagination(unpaidGrns);
  const bySupplierPager = useClientPagination(bySupplier);
  const historyPager = useClientPagination(historyItems);

  const mpSupplierUnpaidGrns = useMemo(
    () => unpaidGrns.filter((g) => g.supplierId === mpSupplierId),
    [unpaidGrns, mpSupplierId],
  );

  const mpSupplierCredit = useMemo(() => {
    const row = bySupplier.find((s) => s.supplierId === mpSupplierId);
    return Number(row?.availableCredit ?? 0);
  }, [bySupplier, mpSupplierId]);

  const paySupplierCredit = useMemo(() => {
    const row = bySupplier.find((s) => s.supplierId === paySupplierId);
    return Number(row?.availableCredit ?? 0);
  }, [bySupplier, paySupplierId]);

  const mpTotalSettling = mpLines.reduce((sum, l) => {
    const v = Number(l.amount);
    return sum + (Number.isFinite(v) && v > 0 ? v : 0);
  }, 0);

  const openPayGrnModal = (grn: (typeof unpaidGrns)[number]) => {
    setPaySupplierId(grn.supplierId);
    setPayGrnTarget({
      id: grn.id,
      grnNumber: grn.grnNumber,
      supplierName: grn.supplierName,
      totalAmount: grn.totalAmount,
      paidAmount: grn.paidAmount,
      outstandingAmount: grn.outstandingAmount,
    });
    setPayDialogOpen(true);
  };

  const mpSelectedTotal = useMemo(
    () =>
      mpSupplierUnpaidGrns
        .filter((g) => mpSelectedGrnIds.includes(g.id))
        .reduce((sum, g) => sum + Number(g.outstandingAmount || 0), 0),
    [mpSupplierUnpaidGrns, mpSelectedGrnIds],
  );

  const mpAccountRequestedTotals = new Map<string, number>();
  for (const line of mpLines) {
    if (line.paymentMethod === 'CREDIT_POOL' || line.paymentMethod === 'CHEQUE') continue;
    if (!line.accountId) continue;
    const val = Number(line.amount);
    if (!Number.isFinite(val) || val <= 0) continue;
    mpAccountRequestedTotals.set(
      line.accountId,
      (mpAccountRequestedTotals.get(line.accountId) ?? 0) + val,
    );
  }
  const hasMpInsufficientBalance = Array.from(mpAccountRequestedTotals.entries()).some(
    ([acctId, needed]) => {
      const acct = accountsData?.items.find((a) => a.id === acctId);
      return acct !== undefined && needed > acct.availableBalance + 0.005;
    },
  );

  const syncSingleLineAmount = (nextSelectedIds: string[]) => {
    const nextTotal = mpSupplierUnpaidGrns
      .filter((g) => nextSelectedIds.includes(g.id))
      .reduce((sum, g) => sum + Number(g.outstandingAmount || 0), 0);
    setMpLines((prev) => {
      if (prev.length !== 1) return prev;
      return [{ ...prev[0], amount: nextTotal > 0 ? nextTotal.toFixed(2) : '' }];
    });
  };

  const handleToggleMpGrn = (grnId: string, checked: boolean) => {
    const nextIds = checked
      ? [...mpSelectedGrnIds, grnId]
      : mpSelectedGrnIds.filter((id) => id !== grnId);
    setMpSelectedGrnIds(nextIds);
    syncSingleLineAmount(nextIds);
  };

  const handleToggleAllMpGrns = (checked: boolean) => {
    const nextIds = checked ? mpSupplierUnpaidGrns.map((g) => g.id) : [];
    setMpSelectedGrnIds(nextIds);
    syncSingleLineAmount(nextIds);
  };

  const handleMpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mpSupplierId) {
      notify.error('Select a supplier first');
      return;
    }
    const parsedLines = mpLines.map((l) => ({
      paymentMethod: l.paymentMethod,
      amount: Number(l.amount),
      referenceNo: l.referenceNo.trim() || undefined,
      accountId:
        l.paymentMethod !== 'CREDIT_POOL' && l.paymentMethod !== 'CHEQUE'
          ? l.accountId || undefined
          : undefined,
    }));
    if (parsedLines.some((l) => !Number.isFinite(l.amount) || l.amount <= 0)) {
      notify.error('Every payment method amount must be greater than 0');
      return;
    }

    setMpSubmitting(true);
    try {
      await api(`/clinic/inventory/suppliers/${mpSupplierId}/payments`, {
        method: 'POST',
        toast: false,
        json: {
          grnIds: mpSelectedGrnIds.length > 0 ? mpSelectedGrnIds : undefined,
          lines: parsedLines,
          notes: mpNotes.trim() || undefined,
        },
      });
      notify.success('Supplier payment recorded');
      setMpSelectedGrnIds([]);
      setMpLines([{ paymentMethod: 'CASH', amount: '', referenceNo: '', accountId: '' }]);
      setMpNotes('');
      void invalidateAccounts();
      void queryClient.invalidateQueries({ queryKey: ['supplier-cashbook-outstanding'] });
      void queryClient.invalidateQueries({ queryKey: ['supplier-cashbook-payments'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-supplier-profile', mpSupplierId] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to record payment');
    } finally {
      setMpSubmitting(false);
    }
  };

  const exportHistoryCsv = () => {
    const header = ['Date', 'Supplier', 'GRN No', 'Method', 'Reference No', 'Notes', 'Amount (LKR)'];
    const rows = historyItems.map((item) => [
      formatDate(item.paidAt),
      item.supplierName,
      item.grnNumber ?? 'Advance / Credit',
      formatMethodLabel(item.paymentMethod),
      item.referenceNo ?? '',
      item.notes ?? '',
      item.amount,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `supplier-cashbook-${historyFrom || 'all'}-to-${historyTo || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = outstandingData?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Supplier Management</h1>
          <p className="text-sm text-muted-foreground">
            Manage medicine &amp; stock suppliers, track outstanding balances, settle GRNs, and review payment history.
          </p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as SupplierManagementTab)}>
        <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-grid sm:grid-cols-4">
          <TabsTrigger value="suppliers" className="gap-1.5">
            <Building2 className="h-4 w-4" />
            Suppliers
          </TabsTrigger>
          <TabsTrigger value="outstanding" className="gap-1.5">
            <Receipt className="h-4 w-4" />
            Outstanding
          </TabsTrigger>
          <TabsTrigger value="make-payment" className="gap-1.5">
            <Banknote className="h-4 w-4" />
            Make Payment
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-1.5">
            <History className="h-4 w-4" />
            Payment History
          </TabsTrigger>
        </TabsList>

        {/* SUPPLIERS TAB */}
        <TabsContent value="suppliers" className="space-y-4 mt-4">
          <SuppliersPage embedded />
        </TabsContent>

        {/* OUTSTANDING TAB */}
        <TabsContent value="outstanding" className="space-y-4 mt-4">
          {outstandingError && (
            <Alert variant="destructive">
              <AlertDescription>
                {outstandingError instanceof ApiError
                  ? outstandingError.message
                  : 'Failed to load supplier outstanding data'}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total Outstanding</p>
                  <p className="text-xl font-bold text-destructive tabular-nums">
                    LKR {formatCompactMoney(Number(summary?.totalOutstanding ?? 0))}
                  </p>
                </div>
                <Wallet className="h-5 w-5 text-destructive/70" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Suppliers with Outstanding</p>
                  <p className="text-xl font-bold tabular-nums">
                    {summary?.suppliersWithOutstanding ?? 0}
                  </p>
                </div>
                <Users className="h-5 w-5 text-muted-foreground" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Unpaid Orders (GRNs)</p>
                  <p className="text-xl font-bold tabular-nums">{summary?.unpaidOrdersCount ?? 0}</p>
                </div>
                <Receipt className="h-5 w-5 text-amber-500" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Available Credit Pool</p>
                  <p className="text-xl font-bold text-emerald-600 tabular-nums">
                    LKR {formatCompactMoney(Number(summary?.availableCreditPool ?? 0))}
                  </p>
                </div>
                <CreditCard className="h-5 w-5 text-emerald-600/70" />
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="Search GRN no, supplier..."
                  value={outstandingSearch}
                  onChange={(e) => setOutstandingSearch(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={outstandingView === 'by_supplier' ? 'default' : 'outline'}
                  onClick={() => setOutstandingView('by_supplier')}
                >
                  By Supplier
                </Button>
                <Button
                  size="sm"
                  variant={outstandingView === 'unpaid_grns' ? 'default' : 'outline'}
                  onClick={() => setOutstandingView('unpaid_grns')}
                >
                  Unpaid Orders
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {outstandingView === 'unpaid_grns' ? (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>GRN No</TableHead>
                        <TableHead>Supplier</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="text-right">Invoice Total (LKR)</TableHead>
                        <TableHead className="text-right">Paid (LKR)</TableHead>
                        <TableHead className="text-right">Outstanding (LKR)</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {outstandingLoading ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            Loading unpaid GRNs...
                          </TableCell>
                        </TableRow>
                      ) : unpaidGrnsPager.pagedItems.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">
                            No unpaid GRNs found.
                          </TableCell>
                        </TableRow>
                      ) : (
                        unpaidGrnsPager.pagedItems.map((grn) => (
                          <TableRow key={grn.id}>
                            <TableCell className="font-medium">{grn.grnNumber}</TableCell>
                            <TableCell>
                              <button
                                type="button"
                                className="hover:underline text-left font-medium"
                                onClick={() => navigate(`/suppliers/${grn.supplierId}`)}
                              >
                                {grn.supplierName}
                              </button>
                            </TableCell>
                            <TableCell>{formatDate(grn.createdAt)}</TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(grn.totalAmount)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-emerald-600">
                              {formatMoney(grn.paidAmount)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-semibold text-destructive">
                              {formatMoney(grn.outstandingAmount)}
                            </TableCell>
                            <TableCell>
                              <Badge tone={grn.status === 'PARTIAL' ? 'pending' : 'failed'}>
                                {grn.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button size="sm" onClick={() => openPayGrnModal(grn)}>
                                Pay GRN
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  <div className="p-3 border-t">
                    <TablePagination
                      total={unpaidGrnsPager.total}
                      limit={unpaidGrnsPager.limit}
                      offset={unpaidGrnsPager.offset}
                      onPageChange={unpaidGrnsPager.setOffset}
                      onLimitChange={unpaidGrnsPager.onLimitChange}
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Supplier</TableHead>
                        <TableHead className="text-right">Total Billed (LKR)</TableHead>
                        <TableHead className="text-right">Total Paid (LKR)</TableHead>
                        <TableHead className="text-right">Outstanding (LKR)</TableHead>
                        <TableHead className="text-right">Credit Pool (LKR)</TableHead>
                        <TableHead className="text-center">Unpaid GRNs</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {outstandingLoading ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            Loading supplier balances...
                          </TableCell>
                        </TableRow>
                      ) : bySupplierPager.pagedItems.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No suppliers with outstanding balances or credit.
                          </TableCell>
                        </TableRow>
                      ) : (
                        bySupplierPager.pagedItems.map((sup) => (
                          <TableRow key={sup.supplierId}>
                            <TableCell className="font-medium">
                              <button
                                type="button"
                                className="hover:underline text-left"
                                onClick={() => navigate(`/suppliers/${sup.supplierId}`)}
                              >
                                {sup.supplierName}
                              </button>
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatMoney(sup.totalBilled)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-emerald-600">
                              {formatMoney(sup.totalPaid)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums font-semibold text-destructive">
                              {formatMoney(sup.outstanding)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-emerald-600">
                              {formatMoney(sup.availableCredit)}
                            </TableCell>
                            <TableCell className="text-center">{sup.unpaidGrnsCount}</TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  setMpSupplierId(sup.supplierId);
                                  setMpSelectedGrnIds([]);
                                  setActiveTab('make-payment');
                                }}
                              >
                                Make Payment
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                  <div className="p-3 border-t">
                    <TablePagination
                      total={bySupplierPager.total}
                      limit={bySupplierPager.limit}
                      offset={bySupplierPager.offset}
                      onPageChange={bySupplierPager.setOffset}
                      onLimitChange={bySupplierPager.onLimitChange}
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* MAKE PAYMENT TAB */}
        <TabsContent value="make-payment" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Record Supplier / Multi-GRN Payment</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleMpSubmit} className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Select Supplier</Label>
                    <Select
                      value={mpSupplierId}
                      onValueChange={(val) => {
                        setMpSupplierId(val);
                        setMpSelectedGrnIds([]);
                        setMpLines((prev) =>
                          prev.length === 1 ? [{ ...prev[0], amount: '' }] : prev,
                        );
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a supplier..." />
                      </SelectTrigger>
                      <SelectContent>
                        {suppliers.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.name} ({s.mobileNumber})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Notes (Optional)</Label>
                    <Input
                      placeholder="e.g. Monthly settlement or advance"
                      value={mpNotes}
                      onChange={(e) => setMpNotes(e.target.value)}
                    />
                  </div>
                </div>

                {mpSupplierId && (
                  <div className="space-y-2">
                    <Label>
                      Unpaid GRNs for Selected Supplier (leave unchecked for Advance / Credit)
                    </Label>
                    <div className="rounded-md border max-h-56 overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-10">
                              {mpSupplierUnpaidGrns.length > 0 && (
                                <Checkbox
                                  aria-label="Select all unpaid GRNs"
                                  checked={
                                    mpSupplierUnpaidGrns.length > 0 &&
                                    mpSelectedGrnIds.length === mpSupplierUnpaidGrns.length
                                  }
                                  onCheckedChange={(c) => handleToggleAllMpGrns(Boolean(c))}
                                />
                              )}
                            </TableHead>
                            <TableHead>GRN No</TableHead>
                            <TableHead>Date</TableHead>
                            <TableHead className="text-right">Total</TableHead>
                            <TableHead className="text-right">Paid</TableHead>
                            <TableHead className="text-right">Remaining</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {mpSupplierUnpaidGrns.length === 0 ? (
                            <TableRow>
                              <TableCell
                                colSpan={6}
                                className="text-center py-4 text-muted-foreground text-sm"
                              >
                                No unpaid GRNs for this supplier. Payment will be saved as Advance Credit.
                              </TableCell>
                            </TableRow>
                          ) : (
                            mpSupplierUnpaidGrns.map((g) => {
                              const checked = mpSelectedGrnIds.includes(g.id);
                              return (
                                <TableRow key={g.id}>
                                  <TableCell>
                                    <Checkbox
                                      checked={checked}
                                      onCheckedChange={(c) => handleToggleMpGrn(g.id, Boolean(c))}
                                    />
                                  </TableCell>
                                  <TableCell className="font-medium">{g.grnNumber}</TableCell>
                                  <TableCell>{formatDate(g.createdAt)}</TableCell>
                                  <TableCell className="text-right tabular-nums">
                                    {formatMoney(g.totalAmount)}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums text-emerald-600">
                                    {formatMoney(g.paidAmount)}
                                  </TableCell>
                                  <TableCell className="text-right tabular-nums font-semibold text-destructive">
                                    {formatMoney(g.outstandingAmount)}
                                  </TableCell>
                                </TableRow>
                              );
                            })
                          )}
                        </TableBody>
                      </Table>
                    </div>
                    {mpSupplierUnpaidGrns.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
                        <div>
                          <span className="text-muted-foreground">Selected: </span>
                          <span className="font-medium">{mpSelectedGrnIds.length} GRN(s)</span>
                          <span className="mx-2 text-muted-foreground">|</span>
                          <span className="text-muted-foreground">Selected Total: </span>
                          <span className="font-semibold text-destructive tabular-nums">
                            LKR {formatMoney(mpSelectedTotal)}
                          </span>
                        </div>
                        {mpSelectedTotal > 0 && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setMpLines([
                                {
                                  paymentMethod: mpLines[0]?.paymentMethod || 'CASH',
                                  accountId: mpLines[0]?.accountId || '',
                                  amount: mpSelectedTotal.toFixed(2),
                                  referenceNo: mpLines[0]?.referenceNo || '',
                                },
                              ])
                            }
                          >
                            Fill Selected Total
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Payment Methods
                      </Label>
                      {mpSupplierCredit > 0 && (
                        <Badge tone="active">
                          Available Credit: LKR {formatMoney(mpSupplierCredit)}
                        </Badge>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setMpLines((prev) => [
                          ...prev,
                          { paymentMethod: 'BANK_TRANSFER', amount: '', referenceNo: '', accountId: '' },
                        ])
                      }
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add another method
                    </Button>
                  </div>

                  {mpLines.map((line, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-3 rounded-md border p-3">
                      <div className="col-span-12 sm:col-span-4 space-y-1">
                        <Label className="text-xs">Method</Label>
                        <Select
                          value={line.paymentMethod}
                          onValueChange={(val) =>
                            setMpLines((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, paymentMethod: val, accountId: '' } : l,
                              ),
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SUPPLIER_PAYMENT_METHODS.map((m) => (
                              <SelectItem key={m.value} value={m.value}>
                                {m.label}
                              </SelectItem>
                            ))}
                            {mpSupplierCredit > 0 && mpSelectedGrnIds.length > 0 && (
                              <SelectItem value="CREDIT_POOL">
                                Available Credit (LKR {formatMoney(mpSupplierCredit)})
                              </SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-10 sm:col-span-3 space-y-1">
                        <Label className="text-xs">Amount (LKR)</Label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0.01"
                          placeholder="0.00"
                          value={line.amount}
                          onChange={(e) =>
                            setMpLines((prev) =>
                              prev.map((l, i) => (i === idx ? { ...l, amount: e.target.value } : l)),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-10 sm:col-span-4 space-y-1">
                        <Label className="text-xs">Reference No</Label>
                        <Input
                          placeholder="Cheque / Bank ref"
                          value={line.referenceNo}
                          onChange={(e) =>
                            setMpLines((prev) =>
                              prev.map((l, i) =>
                                i === idx ? { ...l, referenceNo: e.target.value } : l,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex items-end justify-end">
                        {mpLines.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-destructive"
                            onClick={() =>
                              setMpLines((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      {line.paymentMethod !== 'CREDIT_POOL' && (
                        <div className="col-span-12 space-y-1">
                          <Label className="text-xs">
                            {line.paymentMethod === 'CASH' ? 'Cash Drawer' : 'Bank Account'}
                          </Label>
                          <FinanceAccountSelect
                            method={line.paymentMethod}
                            accountType={line.paymentMethod === 'CASH' ? 'CASH' : 'BANK'}
                            requiredAmount={
                              line.paymentMethod !== 'CHEQUE'
                                ? mpAccountRequestedTotals.get(line.accountId) ?? (Number(line.amount) || 0)
                                : undefined
                            }
                            value={line.accountId}
                            onChange={(accountId) =>
                              setMpLines((prev) =>
                                prev.map((l, i) => (i === idx ? { ...l, accountId } : l)),
                              )
                            }
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t pt-4">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Total Paying: </span>
                    <span className="text-base font-bold tabular-nums">
                      LKR {formatMoney(mpTotalSettling)}
                    </span>
                  </div>
                  <Button
                    type="submit"
                    disabled={mpSubmitting || !mpSupplierId || mpTotalSettling <= 0 || hasMpInsufficientBalance}
                  >
                    {mpSubmitting ? 'Recording...' : `Pay LKR ${formatMoney(mpTotalSettling)}`}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PAYMENT HISTORY (CASH BOOK LEDGER) TAB */}
        <TabsContent value="history" className="space-y-4 mt-4">
          {paymentsError && (
            <Alert variant="destructive">
              <AlertDescription>
                {paymentsError instanceof ApiError
                  ? paymentsError.message
                  : 'Failed to load payment history'}
              </AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-base">
                  Cash Book Ledger — Total Paid:{' '}
                  <span className="text-emerald-600 tabular-nums">
                    LKR {formatMoney(paymentsData?.totalPaid ?? 0)}
                  </span>
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setHistorySearch('');
                      setHistorySupplierId('ALL');
                      setHistoryMethod('ALL');
                      setHistoryFrom('');
                      setHistoryTo('');
                    }}
                  >
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                    Reset
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportHistoryCsv}>
                    <Download className="mr-1.5 h-3.5 w-3.5" />
                    Export CSV
                  </Button>
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search supplier, GRN, ref..."
                    value={historySearch}
                    onChange={(e) => setHistorySearch(e.target.value)}
                  />
                </div>
                <Select value={historySupplierId} onValueChange={setHistorySupplierId}>
                  <SelectTrigger>
                    <SelectValue placeholder="All suppliers" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Suppliers</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={historyMethod} onValueChange={setHistoryMethod}>
                  <SelectTrigger>
                    <SelectValue placeholder="All methods" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Methods</SelectItem>
                    {SUPPLIER_PAYMENT_METHODS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <DateRangePicker
                  value={{ from: historyFrom, to: historyTo }}
                  onChange={({ from, to }) => {
                    setHistoryFrom(from);
                    setHistoryTo(to);
                  }}
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Supplier</TableHead>
                      <TableHead>GRN No</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Reference No</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead className="text-right">Amount (LKR)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paymentsLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          Loading payment history...
                        </TableCell>
                      </TableRow>
                    ) : historyPager.pagedItems.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          No payments recorded for the selected filters.
                        </TableCell>
                      </TableRow>
                    ) : (
                      historyPager.pagedItems.map((item) => {
                        const isBounced = item.status === 'BOUNCED';
                        return (
                          <TableRow key={item.id} className={isBounced ? 'opacity-75' : undefined}>
                            <TableCell>{formatDate(item.paidAt)}</TableCell>
                            <TableCell className="font-medium">
                              <button
                                type="button"
                                className="hover:underline text-left"
                                onClick={() => navigate(`/suppliers/${item.supplierId}`)}
                              >
                                {item.supplierName}
                              </button>
                            </TableCell>
                            <TableCell>
                              {item.grnNumber ? (
                                <Badge tone="info">{item.grnNumber}</Badge>
                              ) : (
                                <Badge tone="violet">Advance / Credit</Badge>
                              )}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                <span>{formatMethodLabel(item.paymentMethod)}</span>
                                {isBounced && <Badge tone="failed">BOUNCED</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {item.referenceNo || '—'}
                            </TableCell>
                            <TableCell className="text-muted-foreground max-w-48 truncate">
                              {item.notes || '—'}
                            </TableCell>
                            <TableCell
                              className={`text-right tabular-nums font-semibold ${
                                isBounced ? 'line-through text-muted-foreground' : ''
                              }`}
                            >
                              {formatMoney(item.amount)}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                <div className="p-3 border-t">
                  <TablePagination
                    total={historyPager.total}
                    limit={historyPager.limit}
                    offset={historyPager.offset}
                    onPageChange={historyPager.setOffset}
                    onLimitChange={historyPager.onLimitChange}
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {paySupplierId && (
        <RecordSupplierPaymentDialog
          open={payDialogOpen}
          onOpenChange={setPayDialogOpen}
          supplierId={paySupplierId}
          bills={[]}
          grnTarget={payGrnTarget}
          availableCredit={paySupplierCredit}
          onSuccess={() => {
            setPayGrnTarget(null);
          }}
        />
      )}
    </div>
  );
}
