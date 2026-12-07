import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Plus,
  RotateCcw,
  Search,
  Store,
} from 'lucide-react';
import { InvoiceFormDialog } from '@/components/invoice-form-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PosRegister } from '@/features/billing/components/PosRegister';
import { api, ApiError } from '@/lib/api';

type InvoiceRow = {
  id: string;
  invoiceNumber: string | null;
  patientName: string;
  patientNumber: string;
  status: string;
  invoiceTotal: string;
  paid: string;
  balance: string;
  settlement: string;
  /** Every method used to pay the invoice, in the order first used. */
  paymentMethods: string[];
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  CARD_EXTERNAL: 'Card',
  BANK_TRANSFER: 'Bank Transfer',
};

function paymentMethodLabel(methods: string[] | undefined) {
  return (methods ?? []).map((m) => PAYMENT_METHOD_LABELS[m] ?? m).join(' + ') || '—';
}

function statusTone(status: string, settlement: string) {
  const value = status === 'ISSUED' ? settlement : status;
  if (value === 'PAID' || value === 'SETTLED') return 'active' as const;
  if (value === 'PARTIAL' || value === 'PARTIALLY_PAID' || value === 'ISSUED' || value === 'UNPAID') {
    return 'pending' as const;
  }
  if (value === 'VOID' || value === 'VOIDED' || value === 'CANCELLED') return 'suspended' as const;
  return 'default' as const;
}

function getTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const;

export function InvoicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'invoices' ? 'invoices' : 'pos';

  const [q, setQ] = useState('');
  const [fromDate, setFromDate] = useState(() => getTodayIso());
  const [toDate, setToDate] = useState(() => getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState('ALL');
  const [invoiceStatus, setInvoiceStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(25);
  const [total, setTotal] = useState(0);

  const [items, setItems] = useState<InvoiceRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const handleTabChange = (val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val === 'invoices') {
      next.set('tab', 'invoices');
    } else {
      next.delete('tab');
    }
    setSearchParams(next, { replace: true });
  };

  const openCreate = useCallback(() => setCreateOpen(true), []);

  const closeCreate = useCallback(
    (open: boolean) => {
      setCreateOpen(open);
      if (!open) {
        const next = new URLSearchParams(searchParams);
        next.delete('create');
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    if (searchParams.get('create') === '1') openCreate();
  }, [searchParams, openCreate]);

  const load = useCallback(
    async (opts?: {
      search?: string;
      from?: string;
      to?: string;
      method?: string;
      status?: string;
      pageNum?: number;
      limitNum?: number;
    }) => {
      setError(null);
      const searchVal = opts?.search ?? q;
      const fromVal = opts?.from !== undefined ? opts.from : fromDate;
      const toVal = opts?.to !== undefined ? opts.to : toDate;
      const methodVal = opts?.method ?? paymentMethod;
      const statusVal = opts?.status ?? invoiceStatus;
      const pageVal = opts?.pageNum ?? page;
      const limitVal = opts?.limitNum ?? pageSize;
      const [rangeFrom, rangeTo] =
        fromVal && toVal && fromVal > toVal ? [toVal, fromVal] : [fromVal, toVal];

      const params = new URLSearchParams({
        limit: String(limitVal),
        offset: String((pageVal - 1) * limitVal),
      });
      if (searchVal.trim()) params.set('q', searchVal.trim());
      if (rangeFrom) params.set('from', rangeFrom);
      if (rangeTo) params.set('to', rangeTo);
      if (methodVal !== 'ALL') params.set('method', methodVal);
      if (statusVal !== 'ALL') params.set('status', statusVal);

      try {
        const data = await api<{ items: InvoiceRow[]; total?: number }>(
          `/clinic/invoices?${params.toString()}`,
        );
        setItems(data.items);
        setTotal(data.total ?? data.items.length);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Unable to load invoices');
      }
    },
    [q, fromDate, toDate, paymentMethod, invoiceStatus, page, pageSize],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const handleResetFilters = () => {
    const today = getTodayIso();
    setQ('');
    setFromDate(today);
    setToDate(today);
    setPaymentMethod('ALL');
    setInvoiceStatus('ALL');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startRow = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow = Math.min(total, page * pageSize);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Invoicing & POS</h1>
          <p className="text-sm text-muted-foreground">
            Review clinic invoices, track settlements, or process rapid front-desk point-of-sale checkouts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleTabChange(activeTab === 'pos' ? 'invoices' : 'pos')}
            className="gap-1.5 cursor-pointer text-xs"
          >
            {activeTab === 'pos' ? (
              <>
                <FileText className="size-3.5" />
                View Invoices Table
              </>
            ) : (
              <>
                <Store className="size-3.5" />
                Open POS Register
              </>
            )}
          </Button>
          <Button type="button" size="sm" onClick={openCreate} className="gap-1.5 cursor-pointer text-xs">
            <Plus className="size-3.5" />
            New invoice
          </Button>
        </div>
      </div>

      {/* Tabs Container */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid w-full max-w-xs grid-cols-2">
          <TabsTrigger value="pos" className="gap-1.5 cursor-pointer text-xs">
            <Store className="size-4" />
            <span>POS Register</span>
          </TabsTrigger>
          <TabsTrigger value="invoices" className="gap-1.5 cursor-pointer text-xs">
            <FileText className="size-4" />
            <span>Invoices</span>
          </TabsTrigger>
        </TabsList>

        {/* ======================================================== */}
        {/* TAB 1: Point of Sale (POS) Counter UI                    */}
        {/* ======================================================== */}
        <TabsContent value="pos" className="space-y-4 outline-none">
          <PosRegister
            onInvoiceCreated={() => void load()}
            onSwitchToInvoices={() => handleTabChange('invoices')}
          />
        </TabsContent>

        {/* ======================================================== */}
        {/* TAB 2: Invoices Historical Table                         */}
        {/* ======================================================== */}
        <TabsContent value="invoices" className="space-y-4 outline-none">
          <Card className="overflow-hidden shadow-none border-border">
            <CardHeader className="gap-4 border-0 pb-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <CardTitle className="text-base font-semibold">Invoice list</CardTitle>
                  <CardDescription>Search by invoice number, patient name, or ID.</CardDescription>
                </div>
                <form
                  className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
                  onSubmit={(event) => {
                    event.preventDefault();
                    setPage(1);
                    void load({ pageNum: 1 });
                  }}
                >
                  <div className="relative sm:w-64">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={q}
                      onChange={(event) => {
                        setQ(event.target.value);
                        setPage(1);
                      }}
                      placeholder="Invoice, patient name, or ID"
                      className="h-9 pl-8 text-xs"
                    />
                  </div>
                  <Button type="submit" variant="secondary" size="sm" className="h-9 cursor-pointer text-xs">
                    Search
                  </Button>
                </form>
              </div>

              {/* Date range, Payment Method, and Status filters */}
              <div className="grid grid-cols-1 gap-3 border-t border-border/60 pt-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
                <div className="space-y-1">
                  <Label htmlFor="inv-from-date" className="text-xs text-muted-foreground">
                    From Date
                  </Label>
                  <Input
                    id="inv-from-date"
                    type="date"
                    value={fromDate}
                    onChange={(e) => {
                      setFromDate(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inv-to-date" className="text-xs text-muted-foreground">
                    To Date
                  </Label>
                  <Input
                    id="inv-to-date"
                    type="date"
                    value={toDate}
                    onChange={(e) => {
                      setToDate(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inv-payment-method" className="text-xs text-muted-foreground">
                    Payment Method
                  </Label>
                  <select
                    id="inv-payment-method"
                    value={paymentMethod}
                    onChange={(e) => {
                      setPaymentMethod(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                  >
                    <option value="ALL">All methods</option>
                    <option value="CASH">Cash</option>
                    <option value="CARD_EXTERNAL">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="inv-status" className="text-xs text-muted-foreground">
                    Invoice Status
                  </Label>
                  <select
                    id="inv-status"
                    value={invoiceStatus}
                    onChange={(e) => {
                      setInvoiceStatus(e.target.value);
                      setPage(1);
                    }}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
                  >
                    <option value="ALL">All statuses</option>
                    <option value="DRAFT">Draft</option>
                    <option value="PAID">Paid</option>
                    <option value="PARTIALLY_PAID">Partially Paid</option>
                    <option value="UNPAID">Unpaid</option>
                    <option value="VOIDED">Voided</option>
                  </select>
                </div>
                <div className="flex items-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleResetFilters}
                    className="h-9 gap-1.5 cursor-pointer text-xs"
                    title="Reset filters to today"
                  >
                    <RotateCcw className="size-3.5" />
                    Reset
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-0 pt-0 pb-0">
              {error ? <p className="px-6 py-4 text-sm text-destructive">{error}</p> : null}
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Invoice</TableHead>
                    <TableHead>Patient</TableHead>
                    <TableHead className="text-right">Total (LKR)</TableHead>
                    <TableHead className="text-right">Paid (LKR)</TableHead>
                    <TableHead className="text-right">Balance (LKR)</TableHead>
                    <TableHead>Payment Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="py-12 text-center text-muted-foreground">
                        <FileText className="size-6 opacity-30 mx-auto mb-2" />
                        <p className="font-medium text-sm">No invoices found</p>
                        <p className="text-xs">Try adjusting the date or status filters, or switch to POS to record a checkout.</p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    items.map((item) => {
                      const isDraft = item.status === 'DRAFT';
                      const label = item.status === 'ISSUED' ? item.settlement : item.status;
                      return (
                        <TableRow key={item.id}>
                          <TableCell className="font-medium font-mono text-xs text-foreground">
                            {item.invoiceNumber ?? 'Draft'}
                          </TableCell>
                          <TableCell className="text-foreground">
                            <div className="font-medium text-sm">{item.patientName}</div>
                            <span className="font-mono text-xs text-muted-foreground">
                              {item.patientNumber}
                            </span>
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-semibold font-mono text-xs">
                            {item.invoiceTotal}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground font-mono text-xs">
                            {item.paid}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground font-mono text-xs">
                            {item.balance}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {paymentMethodLabel(item.paymentMethods)}
                          </TableCell>
                          <TableCell>
                            {isDraft ? (
                              <Link
                                to={`/billing/invoices/${item.id}`}
                                title="Open draft invoice"
                                className="inline-flex items-center rounded-md border border-sky-500/30 bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase text-sky-700 transition-colors hover:bg-sky-500/25 dark:bg-sky-500/20 dark:text-sky-300 dark:hover:bg-sky-500/30"
                              >
                                Draft
                              </Link>
                            ) : (
                              <Badge tone={statusTone(item.status, item.settlement)}>{label}</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              asChild
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-7 text-muted-foreground hover:text-foreground"
                              title="View / Print invoice"
                            >
                              <Link to={`/billing/invoices/${item.id}`} aria-label={`View ${item.invoiceNumber ?? 'draft invoice'}`}>
                                <Eye className="size-3.5" />
                              </Link>
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>

              {/* Pagination Footer */}
              <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <span>Rows per page:</span>
                  <select
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setPage(1);
                    }}
                    className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-hidden focus:ring-1 focus:ring-ring"
                  >
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <option key={size} value={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                  <span className="ml-2">
                    Showing {startRow}–{endRow} of {total}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 cursor-pointer"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8 cursor-pointer"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      aria-label="Next page"
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <InvoiceFormDialog
        open={createOpen}
        onOpenChange={closeCreate}
        onCreated={() => void load()}
      />
    </div>
  );
}
