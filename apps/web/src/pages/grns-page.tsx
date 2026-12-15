import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Plus, RotateCcw, Search } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { CreateGrnDialog } from '@/features/inventory/components/create-grn-dialog';
import { GrnDetailDialog } from '@/features/inventory/components/grn-detail-dialog';
import { SearchableSelect } from '@/features/inventory/components/searchable-select';
import { useClientPagination } from '@/features/inventory/hooks/use-pagination';
import type { GrnSummary, StockItem, Supplier } from '@/features/inventory/types';
import { api, ApiError } from '@/lib/api';

export function GrnsPage() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedGrnId, setSelectedGrnId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const { data: grnsData, isLoading, error } = useQuery({
    queryKey: ['inventory-grns'],
    queryFn: () => api<{ items: GrnSummary[] }>('/clinic/inventory/grns'),
  });

  const { data: suppliersData } = useQuery({
    queryKey: ['inventory-suppliers', 'active'],
    queryFn: () => api<{ items: Supplier[] }>('/clinic/inventory/suppliers?activeOnly=true'),
  });

  const { data: stockItemsData } = useQuery({
    queryKey: ['inventory-stock-items', ''],
    queryFn: () => api<{ items: StockItem[] }>('/clinic/inventory/stock-items?activeOnly=true'),
  });

  const grns = grnsData?.items ?? [];
  const suppliers = suppliersData?.items ?? [];
  const stockItems = stockItemsData?.items ?? [];

  const grnSuppliers = useMemo(() => {
    const map = new Map<string, string>();
    for (const grn of grns) {
      map.set(grn.supplierId, grn.supplierName);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [grns]);

  const filteredGrns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return grns.filter((grn) => {
      if (supplierFilter !== 'all' && grn.supplierId !== supplierFilter) return false;
      if (dateFilter) {
        const d = new Date(grn.createdAt);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        if (`${y}-${m}-${day}` !== dateFilter) return false;
      }
      if (
        q &&
        !grn.grnNumber.toLowerCase().includes(q) &&
        !grn.supplierName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [grns, search, supplierFilter, dateFilter]);
  const grnsPager = useClientPagination(filteredGrns);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">GRN (Good Received Notes)</h1>
          <p className="text-sm text-muted-foreground">
            Record incoming stock from suppliers. Saving a GRN automatically updates Stock Master
            and Stock Ledger.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create GRN
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load GRNs'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
            GRN History
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search GRN no, supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <SearchableSelect
              value={supplierFilter}
              onValueChange={setSupplierFilter}
              options={[
                { value: 'all', label: 'All Suppliers' },
                ...grnSuppliers.map((s) => ({
                  value: s.id,
                  label: s.name,
                })),
              ]}
              placeholder="All Suppliers"
              searchPlaceholder="Search supplier..."
              className="w-full sm:w-52"
            />
            <Input
              type="date"
              className="w-full sm:w-40"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setSupplierFilter('all');
                setDateFilter('');
              }}
              title="Reset filters"
              className="h-9 gap-1.5 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>GRN No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead className="text-right">Total Amount (LKR)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Loading GRN history...
                  </TableCell>
                </TableRow>
              ) : filteredGrns.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    {grns.length === 0
                      ? 'No GRNs recorded yet. Click "Create GRN" to receive stock.'
                      : 'No GRNs match your search or filter.'}
                  </TableCell>
                </TableRow>
              ) : (
                grnsPager.pagedItems.map((grn) => (
                  <TableRow
                    key={grn.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => setSelectedGrnId(grn.id)}
                  >
                    <TableCell className="font-mono font-medium">{grn.grnNumber}</TableCell>
                    <TableCell>
                      {new Date(grn.createdAt).toLocaleDateString('en-LK', {
                        year: 'numeric',
                        month: 'short',
                        day: '2-digit',
                      })}
                    </TableCell>
                    <TableCell>{grn.supplierName}</TableCell>
                    <TableCell className="text-right">{grn.itemsCount}</TableCell>
                    <TableCell className="text-right font-mono font-semibold">
                      {grn.totalAmount}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          <div className="mt-4 border-t border-border/70 pt-3">
            <TablePagination
              total={grnsPager.total}
              limit={grnsPager.limit}
              offset={grnsPager.offset}
              onPageChange={grnsPager.setOffset}
              onLimitChange={grnsPager.onLimitChange}
            />
          </div>
        </CardContent>
      </Card>

      <CreateGrnDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        suppliers={suppliers}
        stockItems={stockItems}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-grns'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-stock-items'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-stock-ledger'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-supplier-profile'] });
        }}
      />

      <GrnDetailDialog
        grnId={selectedGrnId}
        onOpenChange={(open) => {
          if (!open) setSelectedGrnId(null);
        }}
      />
    </div>
  );
}
