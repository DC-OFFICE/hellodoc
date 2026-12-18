import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, FlaskConical, Search, Wallet } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import type { LabOrdersResponse } from '@/features/lab/types';
import { api, ApiError } from '@/lib/api';

export function LabOrdersPage() {
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data, isLoading, error } = useQuery({
    queryKey: ['lab-orders', search, fromDate, toDate],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return api<LabOrdersResponse>(`/clinic/lab/orders${qs}`);
    },
  });

  const orders = data?.items ?? [];
  const pager = useClientPagination(orders);

  const summary = useMemo(() => {
    const totalRevenue = orders.reduce((s, o) => s + Number(o.sellingPrice), 0);
    const totalCost = orders.reduce((s, o) => s + Number(o.totalCost), 0);
    return {
      total: orders.length,
      totalRevenue: totalRevenue.toFixed(2),
      totalCost: totalCost.toFixed(2),
    };
  }, [orders]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Lab Orders</h1>
        <p className="text-sm text-muted-foreground">
          Completed in-house lab tests billed through POS, automatically synced with patient
          history and inventory.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="shadow-none border-sky-500/25 bg-linear-to-br from-sky-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <FlaskConical className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Lab Tests</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">{summary.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Revenue</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">LKR {summary.totalRevenue}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border-violet-500/25 bg-linear-to-br from-violet-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400">
              <Wallet className="size-5" />
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Total Test Cost</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums">LKR {summary.totalCost}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load lab orders'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4 text-muted-foreground" />
            Completed Lab Orders
          </CardTitle>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Order, patient, test..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="w-full sm:w-56">
              <DateRangePicker
                value={{ from: fromDate, to: toDate }}
                align="end"
                allowClear
                placeholder="Filter by date range"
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
                <TableHead>Order No.</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Lab Test</TableHead>
                <TableHead>Invoice</TableHead>
                <TableHead className="text-right">Price (LKR)</TableHead>
                <TableHead className="text-right">Cost (LKR)</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    Loading lab orders...
                  </TableCell>
                </TableRow>
              ) : orders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                    No lab orders recorded yet.
                  </TableCell>
                </TableRow>
              ) : (
                pager.pagedItems.map((order) => (
                  <TableRow key={order.id}>
                    <TableCell className="font-mono text-xs">{order.orderNumber}</TableCell>
                    <TableCell>
                      <Link
                        to={`/patients/${order.patientId}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {order.patientName}
                      </Link>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {order.patientNumber}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{order.serviceName}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {order.serviceCode}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {order.invoiceNumber || '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono">{order.sellingPrice}</TableCell>
                    <TableCell className="text-right font-mono text-muted-foreground">
                      {order.totalCost}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(order.orderedAt).toLocaleString('en-LK', {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge tone="active">{order.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))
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
