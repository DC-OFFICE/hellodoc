import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, CheckCircle2, Info, RotateCcw } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { SearchableSelect } from '@/features/inventory/components/searchable-select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import { useClientPagination } from '@/features/inventory/hooks/use-pagination';
import type {
  StockItem,
  StockLedgerCounts,
  StockLedgerResponse,
} from '@/features/inventory/types';
import { clinicTodayIso } from '@/features/sessions/utils/session-formatters';
import { api, ApiError } from '@/lib/api';

const LEDGER_FILTER_PILLS: {
  value: keyof StockLedgerCounts;
  label: string;
}[] = [
  { value: 'ALL', label: 'All' },
  { value: 'GRN', label: 'GRN (In)' },
  { value: 'SELL', label: 'Sell (Out)' },
  { value: 'EXPIRED_WRITEOFF', label: 'Expired Write-off' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
];

function formatLedgerDateLabel(isoDate: string) {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatQty(value: number) {
  return value.toLocaleString('en-US');
}

export function StockLedgerPage() {
  const today = useMemo(() => clinicTodayIso(), []);
  const [stockItemId, setStockItemId] = useState('ALL');
  const [inOutType, setInOutType] = useState<keyof StockLedgerCounts>('ALL');
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);

  const { data: itemsData } = useQuery({
    queryKey: ['inventory-stock-items', ''],
    queryFn: () => api<{ items: StockItem[] }>('/clinic/inventory/stock-items'),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-stock-ledger', stockItemId, inOutType, fromDate, toDate],
    queryFn: () => {
      const params = new URLSearchParams();
      if (stockItemId !== 'ALL') params.set('stockItemId', stockItemId);
      if (inOutType !== 'ALL') params.set('inOutType', inOutType);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return api<StockLedgerResponse>(`/clinic/inventory/stock-ledger${qs}`);
    },
  });

  const stockItems = itemsData?.items ?? [];
  const selectedItem = useMemo(
    () => stockItems.find((item) => item.id === stockItemId) ?? null,
    [stockItems, stockItemId],
  );
  const entries = data?.items ?? [];
  const counts = data?.counts;
  const isRangeMode =
    stockItemId !== 'ALL' &&
    Boolean(fromDate) &&
    Boolean(toDate) &&
    data?.openingBalance !== undefined &&
    data?.closingBalance !== undefined;
  const entriesPager = useClientPagination(entries);

  const unitLabel = selectedItem?.measurementType?.toLowerCase() ?? 'units';
  const netQty = useMemo(
    () => entries.reduce((sum, entry) => sum + entry.creditQty - entry.debitQty, 0),
    [entries],
  );

  const clearFilters = () => {
    setStockItemId('ALL');
    setInOutType('ALL');
    setFromDate(today);
    setToDate(today);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Stock Ledger</h1>
          <p className="text-sm text-muted-foreground">
            {selectedItem ? (
              <>
                Product:{' '}
                <span className="font-semibold text-foreground">{selectedItem.name}</span>{' '}
                <span className="text-muted-foreground">
                  ({selectedItem.brandName} · {selectedItem.measurementType})
                </span>
              </>
            ) : (
              '100% automated stock movement history generated from GRNs (In) and POS sales (Out).'
            )}
          </p>
        </div>

        {isRangeMode ? (
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-sky-200/80 bg-sky-50/80 px-3.5 py-2 dark:border-sky-800/60 dark:bg-sky-950/30">
              <div className="flex size-8 items-center justify-center rounded-lg bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300">
                <Calendar className="size-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-medium text-sky-700 dark:text-sky-300">
                  Opening Balance
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-foreground">
                  {formatQty(data.openingBalance!)} {unitLabel}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/80 px-3.5 py-2 dark:border-emerald-800/60 dark:bg-emerald-950/30">
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                <CheckCircle2 className="size-4" />
              </div>
              <div className="leading-tight">
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Closing Balance
                </div>
                <div className="font-mono text-sm font-bold tabular-nums text-foreground">
                  {formatQty(data.closingBalance!)} {unitLabel}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-lg border border-dashed border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            <Info className="size-3.5 shrink-0" />
            <span>Select a stock item to view Opening &amp; Closing Balance</span>
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load stock ledger'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="space-y-4 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1 sm:max-w-md">
              <SearchableSelect
                value={stockItemId}
                onValueChange={setStockItemId}
                options={[
                  { value: 'ALL', label: 'All Stock Items' },
                  ...stockItems.map((item) => ({
                    value: item.id,
                    label: `${item.name} (${item.brandName})`,
                  })),
                ]}
                placeholder="Filter by item"
                searchPlaceholder="Search stock item..."
              />
            </div>

            <div className="w-full sm:w-72">
              <DateRangePicker
                value={{ from: fromDate, to: toDate }}
                onChange={({ from, to }) => {
                  setFromDate(from);
                  setToDate(to);
                }}
                placeholder="Select date range"
              />
            </div>

            <Button
              variant="outline"
              onClick={clearFilters}
              title="Reset filters"
              className="gap-1.5 sm:ml-auto"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {LEDGER_FILTER_PILLS.map((pill) => {
                const count = counts?.[pill.value] ?? 0;
                const active = inOutType === pill.value;
                return (
                  <Button
                    key={pill.value}
                    type="button"
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    className="h-8 gap-1.5 rounded-full px-3.5 text-xs font-medium"
                    onClick={() => setInOutType(pill.value)}
                  >
                    <span>{pill.label}</span>
                    <span
                      className={
                        active
                          ? 'rounded-full bg-primary-foreground/20 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums'
                          : 'rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground'
                      }
                    >
                      {count}
                    </span>
                  </Button>
                );
              })}
            </div>

            {!isLoading && (
              <div className="text-xs text-muted-foreground tabular-nums">
                {entries.length} {entries.length === 1 ? 'row' : 'rows'}
                {isRangeMode && (
                  <>
                    {' '}
                    · net{' '}
                    <span
                      className={
                        netQty > 0
                          ? 'font-semibold text-emerald-600 dark:text-emerald-400'
                          : netQty < 0
                            ? 'font-semibold text-destructive'
                            : 'font-semibold text-foreground'
                      }
                    >
                      {netQty > 0 ? `+${formatQty(netQty)}` : formatQty(netQty)} {unitLabel}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-10 text-center text-[11px]">#</TableHead>
                  <TableHead className="whitespace-nowrap text-[11px]">DATE &amp; TIME</TableHead>
                  {!isRangeMode && (
                    <TableHead className="whitespace-nowrap text-[11px]">ITEM NAME</TableHead>
                  )}
                  <TableHead className="whitespace-nowrap text-[11px]">BATCH NO / EXPIRY</TableHead>
                  <TableHead className="whitespace-nowrap text-[11px]">MOVEMENT TYPE</TableHead>
                  <TableHead className="whitespace-nowrap text-[11px]">REFERENCE</TableHead>
                  <TableHead className="whitespace-nowrap text-right text-[11px]">
                    STOCK IN
                  </TableHead>
                  <TableHead className="whitespace-nowrap text-right text-[11px]">
                    STOCK OUT
                  </TableHead>
                  <TableHead className="whitespace-nowrap text-right text-[11px]">
                    {isRangeMode ? `BALANCE (${selectedItem?.measurementType.toUpperCase() ?? 'QTY'})` : 'BALANCE'}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell
                      colSpan={isRangeMode ? 8 : 9}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Loading stock ledger...
                    </TableCell>
                  </TableRow>
                ) : (
                  <>
                    {isRangeMode && (
                      <TableRow className="bg-sky-50/70 hover:bg-sky-50/70 dark:bg-sky-950/25 dark:hover:bg-sky-950/25">
                        <TableCell className="text-center text-xs text-muted-foreground">
                          —
                        </TableCell>
                        <TableCell
                          colSpan={2}
                          className="text-sm font-semibold text-sky-800 dark:text-sky-300"
                        >
                          Opening Balance ({formatLedgerDateLabel(fromDate)})
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right font-mono text-sm font-bold tabular-nums text-sky-800 dark:text-sky-300">
                          {formatQty(data.openingBalance!)}
                        </TableCell>
                      </TableRow>
                    )}

                    {entries.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={isRangeMode ? 8 : 9}
                          className="h-24 text-center text-muted-foreground"
                        >
                          {isRangeMode
                            ? 'No stock movements recorded in the selected date range.'
                            : 'No stock movements recorded yet.'}
                        </TableCell>
                      </TableRow>
                    ) : (
                      entriesPager.pagedItems.map((entry, idx) => (
                        <TableRow key={entry.id}>
                          <TableCell className="text-center text-xs text-muted-foreground tabular-nums">
                            {entriesPager.offset + idx + 1}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-foreground">
                            {new Date(entry.transactionDate).toLocaleString('en-GB', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                              hour12: true,
                            })}
                          </TableCell>
                          {!isRangeMode && (
                            <TableCell className="font-medium">
                              {entry.itemName}{' '}
                              <span className="text-xs text-muted-foreground">
                                ({entry.brandName})
                              </span>
                            </TableCell>
                          )}
                          <TableCell className="font-mono text-xs">
                            {entry.batchNumber ? (
                              <div>
                                <div>{entry.batchNumber}</div>
                                {entry.expiryDate && (
                                  <div className="text-[11px] text-muted-foreground">
                                    Exp: {entry.expiryDate}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              tone={
                                entry.inOutType === 'GRN'
                                  ? 'active'
                                  : entry.inOutType === 'EXPIRED_WRITEOFF'
                                    ? 'failed'
                                    : entry.inOutType === 'ADJUSTMENT'
                                      ? 'info'
                                      : 'pending'
                              }
                            >
                              {entry.inOutType === 'GRN'
                                ? 'GRN (In)'
                                : entry.inOutType === 'EXPIRED_WRITEOFF'
                                  ? 'Write-off'
                                  : entry.inOutType === 'ADJUSTMENT'
                                    ? 'Adjustment'
                                    : 'Sell (Out)'}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                            {entry.referenceNumber}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                            {entry.creditQty > 0 ? (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                +{formatQty(entry.creditQty)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold tabular-nums">
                            {entry.debitQty > 0 ? (
                              <span className="text-destructive">
                                -{formatQty(entry.debitQty)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right font-mono text-xs font-semibold tabular-nums">
                            {formatQty(entry.balanceAfter)}
                            {isRangeMode ? (
                              <span className="ml-1 font-sans font-normal text-muted-foreground">
                                {entry.measurementType.toLowerCase()}
                              </span>
                            ) : null}
                          </TableCell>
                        </TableRow>
                      ))
                    )}

                    {isRangeMode && (
                      <TableRow className="bg-emerald-50/60 hover:bg-emerald-50/60 dark:bg-emerald-950/25 dark:hover:bg-emerald-950/25">
                        <TableCell className="text-center text-xs text-muted-foreground">
                          —
                        </TableCell>
                        <TableCell
                          colSpan={2}
                          className="text-sm font-semibold text-foreground"
                        >
                          Closing Balance ({formatLedgerDateLabel(toDate)})
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">—</TableCell>
                        <TableCell className="text-right font-mono text-sm font-bold tabular-nums text-foreground">
                          {formatQty(data.closingBalance!)}
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                )}
              </TableBody>
            </Table>
          </div>
          <div className="mt-4 pt-1">
            <TablePagination
              total={entriesPager.total}
              limit={entriesPager.limit}
              offset={entriesPager.offset}
              onPageChange={entriesPager.setOffset}
              onLimitChange={entriesPager.onLimitChange}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
