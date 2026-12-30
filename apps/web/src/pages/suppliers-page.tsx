import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Mail, MapPin, Phone, Plus, Power, RotateCcw, Search } from 'lucide-react';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { AddSupplierDialog } from '@/features/inventory/components/add-supplier-dialog';
import { useClientPagination } from '@/features/inventory/hooks/use-pagination';
import type { Supplier } from '@/features/inventory/types';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';

export function SuppliersPage({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [toggleTarget, setToggleTarget] = useState<Supplier | null>(null);
  const [toggling, setToggling] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['inventory-suppliers', search],
    queryFn: () => {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      return api<{ items: Supplier[] }>(`/clinic/inventory/suppliers${qs}`);
    },
  });

  const suppliers = data?.items ?? [];
  const filteredSuppliers = suppliers.filter((s) => {
    if (statusFilter === 'active' && !s.active) return false;
    if (statusFilter === 'inactive' && s.active) return false;
    return true;
  });
  const suppliersPager = useClientPagination(filteredSuppliers);

  const handleToggleActive = async () => {
    if (!toggleTarget) return;
    setToggling(true);
    const action = toggleTarget.active ? 'deactivate' : 'activate';
    try {
      await api(`/clinic/inventory/suppliers/${toggleTarget.id}/${action}`, {
        method: 'POST',
        toast: false,
      });
      notify.success(
        toggleTarget.active
          ? `Supplier "${toggleTarget.name}" deactivated`
          : `Supplier "${toggleTarget.name}" activated`,
      );
      setToggleTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : `Failed to ${action} supplier`);
    } finally {
      setToggling(false);
    }
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Suppliers</h1>
            <p className="text-sm text-muted-foreground">
              Manage medicine &amp; stock suppliers, view purchase history, and track payments.
            </p>
          </div>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Supplier
          </Button>
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load suppliers'}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            Registered Suppliers
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search name, mobile, email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
            >
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearch('');
                setStatusFilter('all');
              }}
              title="Reset filters"
              className="h-9 gap-1.5 px-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
            {embedded && (
              <Button size="sm" onClick={() => setAddOpen(true)} className="h-9">
                <Plus className="mr-1.5 h-4 w-4" />
                Add Supplier
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Supplier Name</TableHead>
                <TableHead>Mobile Number</TableHead>
                <TableHead>Email Address</TableHead>
                <TableHead>Physical Address</TableHead>
                <TableHead className="text-right">GRNs</TableHead>
                <TableHead className="text-right">Total Billed (LKR)</TableHead>
                <TableHead className="text-right">Total Paid (LKR)</TableHead>
                <TableHead className="text-right">Outstanding (LKR)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                    Loading suppliers...
                  </TableCell>
                </TableRow>
              ) : filteredSuppliers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                    {suppliers.length === 0
                      ? 'No suppliers found. Click “Add Supplier” to register one.'
                      : 'No suppliers match your search or status filter.'}
                  </TableCell>
                </TableRow>
              ) : (
                suppliersPager.pagedItems.map((s) => {
                  const outstanding = Math.max(
                    0,
                    Number(s.totalBilled ?? 0) - Number(s.totalPaid ?? 0),
                  );
                  return (
                  <TableRow
                    key={s.id}
                    className={`cursor-pointer hover:bg-muted/50 ${
                      !s.active ? 'opacity-65' : ''
                    }`}
                    onClick={() => navigate(`/suppliers/${s.id}`)}
                  >
                    <TableCell className="font-medium">{s.name}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-sm">
                        <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                        {s.mobileNumber}
                      </span>
                    </TableCell>
                    <TableCell>
                      {s.email ? (
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                          {s.email}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {s.physicalAddress ? (
                        <span className="inline-flex items-center gap-1.5 text-sm">
                          <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                          {s.physicalAddress}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{s.billsCount ?? 0}</TableCell>
                    <TableCell className="text-right font-mono">
                      {s.totalBilled ?? '0.00'}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {s.totalPaid ?? '0.00'}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono font-semibold ${
                        outstanding > 0 ? 'text-destructive' : 'text-muted-foreground'
                      }`}
                    >
                      {outstanding.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Badge tone={s.active ? 'active' : 'suspended'}>
                        {s.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="ghost"
                        size="icon"
                        title={s.active ? 'Deactivate' : 'Activate'}
                        aria-label={s.active ? 'Deactivate' : 'Activate'}
                        className={
                          s.active
                            ? 'h-8 w-8 text-destructive hover:text-destructive'
                            : 'h-8 w-8 text-emerald-600 hover:text-emerald-700'
                        }
                        onClick={() => setToggleTarget(s)}
                      >
                        <Power className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <div className="mt-4 border-t border-border/70 pt-3">
            <TablePagination
              total={suppliersPager.total}
              limit={suppliersPager.limit}
              offset={suppliersPager.offset}
              onPageChange={suppliersPager.setOffset}
              onLimitChange={suppliersPager.onLimitChange}
            />
          </div>
        </CardContent>
      </Card>

      <AddSupplierDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-suppliers'] });
        }}
      />

      <ConfirmActionDialog
        open={Boolean(toggleTarget)}
        onOpenChange={(open) => {
          if (!open) setToggleTarget(null);
        }}
        title={toggleTarget?.active ? 'Deactivate Supplier' : 'Activate Supplier'}
        description={
          toggleTarget?.active
            ? `Are you sure you want to deactivate "${toggleTarget?.name ?? ''}"?`
            : `Reactivate "${toggleTarget?.name ?? ''}" so it can be selected in new GRNs?`
        }
        confirmLabel={toggleTarget?.active ? 'Deactivate' : 'Activate'}
        tone={toggleTarget?.active ? 'destructive' : 'default'}
        busy={toggling}
        onConfirm={handleToggleActive}
      />
    </div>
  );
}
