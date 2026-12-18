import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, FlaskConical, Search, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { Input } from '@/components/ui/input';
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
import type { LabPnlReport } from '@/features/lab/types';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';

export function LabExpensesPage() {
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const monthStartStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState(monthStartStr);
  const [toDate, setToDate] = useState(todayStr);

  const { data, isLoading, error } = useQuery({
    queryKey: ['lab-pnl-report', fromDate, toDate],
    queryFn: () => {
      const params = new URLSearchParams();
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      params.set('includeStaffSalary', 'false');
      return api<LabPnlReport>(`/clinic/lab/reports/pnl?${params.toString()}`);
    },
  });

  const pnl = data?.summary;
  const breakdown = data?.testBreakdown ?? [];

  const filteredBreakdown = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return breakdown;
    return breakdown.filter(
      (t) =>
        t.serviceCode.toLowerCase().includes(q) ||
        t.serviceName.toLowerCase().includes(q),
    );
  }, [breakdown, search]);

  const pager = useClientPagination(filteredBreakdown);
  const netProfitNum = Number(pnl?.netProfit ?? 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Lab Expenses &amp; Summary</h1>
        <p className="text-sm text-muted-foreground">
          Auto-calculated test expenses (consumables + additional costs), lab income, and net
          profit from POS lab orders.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load lab expenses summary'}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="shadow-none border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Lab Income (Collected)</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                LKR {pnl?.collectedIncome ?? '0.00'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {pnl?.testsCount ?? 0} tests · Billed LKR {pnl?.billedRevenue ?? '0.00'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border-amber-500/25 bg-linear-to-br from-amber-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <TrendingDown className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Test Expenses</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">
                LKR {pnl?.autoTestOutcome ?? '0.00'}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Items {pnl?.autoItemsCost ?? '0.00'} + Extra {pnl?.autoAdditionalCost ?? '0.00'}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            'shadow-none bg-linear-to-br via-card to-card',
            netProfitNum >= 0
              ? 'border-sky-500/25 from-sky-500/10'
              : 'border-destructive/30 from-destructive/10',
          )}
        >
          <CardContent className="flex items-center gap-3.5 p-4">
            <div
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-xl',
                netProfitNum >= 0
                  ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400'
                  : 'bg-destructive/10 text-destructive',
              )}
            >
              <Wallet className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Net Lab Profit</p>
              <p
                className={cn(
                  'mt-0.5 text-2xl font-bold tabular-nums',
                  netProfitNum >= 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-destructive',
                )}
              >
                LKR {pnl?.netProfit ?? '0.00'}
              </p>
              <p className="text-[11px] text-muted-foreground">Lab Income − Test Expenses</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-muted-foreground" />
              Test-wise Expenses &amp; Profit Breakdown
            </CardTitle>
            <CardDescription>
              Consumable cost, additional cost, revenue, and profit for each lab test billed via
              POS.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search code or lab test..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-56">
              <DateRangePicker
                value={{ from: fromDate, to: toDate }}
                align="end"
                onChange={(next) => {
                  setFromDate(next.from);
                  setToDate(next.to);
                }}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Lab Test</TableHead>
                <TableHead className="text-right">Tests Done</TableHead>
                <TableHead className="text-right">Items Cost (LKR)</TableHead>
                <TableHead className="text-right">Extra Cost (LKR)</TableHead>
                <TableHead className="text-right">Total Expense (LKR)</TableHead>
                <TableHead className="text-right">Revenue (LKR)</TableHead>
                <TableHead className="text-right">Profit (LKR)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Loading lab expenses...
                  </TableCell>
                </TableRow>
              ) : filteredBreakdown.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <FlaskConical className="h-5 w-5 text-muted-foreground/60" />
                      <span>No lab tests found for the selected filter.</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                pager.pagedItems.map((t) => {
                  const pNum = Number(t.profit);
                  return (
                    <TableRow key={t.labServiceId}>
                      <TableCell className="font-mono text-xs">{t.serviceCode}</TableCell>
                      <TableCell className="font-medium">{t.serviceName}</TableCell>
                      <TableCell className="text-right font-mono">{t.volume}</TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        {t.itemsCost}
                      </TableCell>
                      <TableCell className="text-right font-mono text-muted-foreground">
                        {t.additionalCost}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium">
                        {t.totalCost}
                      </TableCell>
                      <TableCell className="text-right font-mono">{t.revenue}</TableCell>
                      <TableCell
                        className={cn(
                          'text-right font-mono font-semibold',
                          pNum >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-destructive',
                        )}
                      >
                        {t.profit}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>

          <div className="mt-4 border-t border-border/70 pt-3">
            <TablePagination
              total={pager.total}
              limit={pager.limit}
              offset={pager.offset}
              onPageChange={pager.setOffset}
              onLimitChange={pager.onLimitChange}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
