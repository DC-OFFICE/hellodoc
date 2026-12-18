import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpenCheck, RotateCcw } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
import type { StockItem, StockLedgerEntry } from '@/features/inventory/types';
import { clinicTodayIso } from '@/features/sessions/utils/session-formatters';
import { api, ApiError } from '@/lib/api';

export function StockLedgerPage() {
  const today = useMemo(() => clinicTodayIso(), []);
  const [stockItemId, setStockItemId] = useState('ALL');
  const [inOutType, setInOutType] = useState('ALL');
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
      return api<{ items: StockLedgerEntry[] }>(`/clinic/inventory/stock-ledger${qs}`);
    },
  });

  const stockItems = itemsData?.items ?? [];
  const entries = data?.items ?? [];
  const entriesPager = useClientPagination(entries);

  const clearFilters = () => {
    setStockItemId('ALL');
    setInOutType('ALL');
    setFromDate(today);
    setToDate(today);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Stock Ledger</h1>
        <p className="text-sm text-muted-foreground">
          100% automated stock movement history generated from GRNs (In) and POS sales (Out).
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load stock ledger'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="space-y-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <BookOpenCheck className="h-4 w-4 text-muted-foreground" />
            Automated Ledger Entries
          </CardTitle>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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

            <Select value={inOutType} onValueChange={setInOutType}>
              <SelectTrigger>
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="GRN">GRN (Stock In)</SelectItem>
                <SelectItem value="SELL">Sell (Stock Out)</SelectItem>
                <SelectItem value="EXPIRED_WRITEOFF">Expired Write-off</SelectItem>
                <SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
              </SelectContent>
            </Select>

            <DateRangePicker
              value={{ from: fromDate, to: toDate }}
              onChange={({ from, to }) => {
                setFromDate(from);
                setToDate(to);
              }}
              placeholder="Select date range"
            />

            <Button variant="outline" onClick={clearFilters} title="Reset filters" className="gap-1.5">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Item Name</TableHead>
                <TableHead>Batch No / Expiry</TableHead>
                <TableHead>Measurement Type</TableHead>
                <TableHead>In/Out Type</TableHead>
                <TableHead className="text-right">Credit (QTY In)</TableHead>
                <TableHead className="text-right">Debit (QTY Out)</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Loading stock ledger...
                  </TableCell>
                </TableRow>
              ) : entries.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    No stock movements recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                entriesPager.pagedItems.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap text-sm">
                      {new Date(entry.transactionDate).toLocaleString('en-LK', {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </TableCell>
                    <TableCell className="font-medium">
                      {entry.itemName}{' '}
                      <span className="text-xs text-muted-foreground">({entry.brandName})</span>
                    </TableCell>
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
                    <TableCell>{entry.measurementType}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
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
                            ? 'GRN'
                            : entry.inOutType === 'EXPIRED_WRITEOFF'
                              ? 'Write-off'
                              : entry.inOutType === 'ADJUSTMENT'
                                ? 'Adjustment'
                                : 'Sell'}
                        </Badge>
                        <span className="font-mono text-xs text-muted-foreground">
                          {entry.referenceNumber}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-emerald-600">
                      {entry.creditQty > 0 ? `+${entry.creditQty}` : '0'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-destructive">
                      {entry.debitQty > 0 ? `-${entry.debitQty}` : '0'}
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {entry.balanceAfter}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <div className="mt-4 border-t border-border/70 pt-3">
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
