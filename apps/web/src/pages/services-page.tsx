import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  DollarSign,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  DeleteServiceDialog,
  ServiceFormDialog,
  type ServiceRecord,
} from '@/components/service-form-dialog';
import { api, ApiError } from '@/lib/api';
import { useClinicAuth } from '@/lib/auth';

export function ServicesPage() {
  const { user } = useClinicAuth();
  const canManageServices = user?.role !== 'clinic_cashier';
  const [services, setServices] = useState<ServiceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filter & Search state
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [limit, setLimit] = useState(10);
  const [offset, setOffset] = useState(0);

  // Dialog states
  const [formOpen, setFormOpen] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceRecord | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState<ServiceRecord | null>(null);
  const [serviceToToggle, setServiceToToggle] = useState<ServiceRecord | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api<{ items: ServiceRecord[] }>('/clinic/billing/services');
      setServices(res.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load clinic services');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServices();
  }, [loadServices]);

  // KPI Calculations
  const kpis = useMemo(() => {
    const total = services.length;
    const active = services.filter((s) => s.active).length;
    const inactive = total - active;
    const activePrices = services
      .filter((s) => s.active)
      .map((s) => Number(s.price))
      .filter((p) => !Number.isNaN(p));
    const avgFee =
      activePrices.length > 0
        ? activePrices.reduce((sum, p) => sum + p, 0) / activePrices.length
        : 0;

    return { total, active, inactive, avgFee };
  }, [services]);

  // Filtered List
  const filtered = useMemo(() => {
    return services.filter((svc) => {
      if (tab === 'ACTIVE' && !svc.active) return false;
      if (tab === 'INACTIVE' && svc.active) return false;
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        svc.code.toLowerCase().includes(q) ||
        svc.name.toLowerCase().includes(q) ||
        (svc.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [services, tab, search]);

  useEffect(() => {
    setOffset(0);
  }, [tab, search]);

  useEffect(() => {
    if (offset > 0 && offset >= filtered.length) {
      setOffset(Math.max(0, Math.floor((filtered.length - 1) / limit) * limit));
    }
  }, [filtered.length, limit, offset]);

  const paginated = useMemo(
    () => filtered.slice(offset, offset + limit),
    [filtered, offset, limit],
  );

  function handleToggleActive(service: ServiceRecord, e: React.MouseEvent) {
    e.stopPropagation();
    setServiceToToggle(service);
  }

  async function confirmToggleActive() {
    if (!serviceToToggle) return;
    const nextActive = !serviceToToggle.active;
    setToggleBusy(true);
    try {
      await api(`/clinic/billing/services/${serviceToToggle.id}`, {
        method: 'PATCH',
        json: { active: nextActive },
      });
      setServices((prev) =>
        prev.map((s) => (s.id === serviceToToggle.id ? { ...s, active: nextActive } : s)),
      );
      setNotice(
        `Service "${serviceToToggle.name}" (${serviceToToggle.code}) marked as ${nextActive ? 'Active' : 'Inactive'}.`,
      );
      setServiceToToggle(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update service status');
    } finally {
      setToggleBusy(false);
    }
  }

  function handleEdit(service: ServiceRecord) {
    setSelectedService(service);
    setFormOpen(true);
  }

  function handleDelete(service: ServiceRecord) {
    setServiceToDelete(service);
    setDeleteOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">Services & Pricing</h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">
            Manage consultation fees, dispensary charges, procedure rates, and billing catalog items.
          </p>
        </div>
        {canManageServices ? (
          <Button
            onClick={() => {
              setSelectedService(null);
              setFormOpen(true);
            }}
            className="gap-1.5"
          >
            <Plus className="size-4" />
            Add Service
          </Button>
        ) : null}
      </div>

      {notice && (
        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/20 dark:text-emerald-200">
          <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
          <AlertDescription className="flex items-center justify-between">
            <span>{notice}</span>
            <button
              onClick={() => setNotice(null)}
              className="text-xs font-semibold hover:underline"
            >
              Dismiss
            </button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Services
            </CardTitle>
            <Layers className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpis.total}</div>
            <p className="text-xs text-muted-foreground mt-1">Catalog items registered</p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Services
            </CardTitle>
            <CheckCircle2 className="size-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {kpis.active}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {kpis.total > 0 ? `${Math.round((kpis.active / kpis.total) * 100)}%` : '0%'} available for cashier billing
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Inactive / Archived
            </CardTitle>
            <Archive className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground">{kpis.inactive}</div>
            <p className="text-xs text-muted-foreground mt-1">Deactivated or seasonal services</p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Average Service Fee
            </CardTitle>
            <DollarSign className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              LKR {kpis.avgFee.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Across active standard services</p>
          </CardContent>
        </Card>
      </div>

      {/* Main Table Card */}
      <Card className="shadow-none">
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs value={tab} onValueChange={(val) => setTab(val as typeof tab)}>
              <TabsList>
                <TabsTrigger value="ALL">All ({kpis.total})</TabsTrigger>
                <TabsTrigger value="ACTIVE">Active ({kpis.active})</TabsTrigger>
                <TabsTrigger value="INACTIVE">Inactive ({kpis.inactive})</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
              <Input
                placeholder="Search by code or name…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 text-sm"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[160px]">Code</TableHead>
                <TableHead>Service Name & Description</TableHead>
                <TableHead className="w-[140px] text-right">Price (LKR)</TableHead>
                <TableHead className="w-[120px] text-center">Status</TableHead>
                {canManageServices ? (
                  <TableHead className="w-[140px] text-right">Actions</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody
              className={
                loading && services.length > 0
                  ? 'pointer-events-none opacity-60 transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              {loading && services.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canManageServices ? 5 : 4} className="h-32 text-center text-sm text-muted-foreground">
                    Loading billing services…
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={canManageServices ? 5 : 4} className="h-32 text-center text-sm text-muted-foreground">
                    {search
                      ? 'No matching services found.'
                      : canManageServices
                        ? 'No services registered yet. Click "Add Service" to start.'
                        : 'No services registered yet.'}
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((service) => (
                  <TableRow key={service.id} className="hover:bg-muted/50 transition-colors">
                    <TableCell>
                      <Badge tone="suspended" className="font-mono text-xs">
                        {service.code}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-foreground">{service.name}</div>
                      {service.description ? (
                        <div className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                          {service.description}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-foreground">
                      LKR {Number(service.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <Badge tone={service.active ? 'active' : 'suspended'}>
                          {service.active ? 'Active' : 'Inactive'}
                        </Badge>
                        {canManageServices ? (
                          <Switch
                            checked={service.active}
                            onCheckedChange={() => {}}
                            onClick={(e) => handleToggleActive(service, e)}
                            title={service.active ? 'Click to deactivate' : 'Click to activate'}
                          />
                        ) : null}
                      </div>
                    </TableCell>
                    {canManageServices ? (
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <TableActionButton
                            label={`Edit ${service.name}`}
                            onClick={() => handleEdit(service)}
                          >
                            <Pencil className="size-3.5" />
                          </TableActionButton>
                          <TableActionButton
                            label={`Delete or archive ${service.name}`}
                            tone="destructive"
                            onClick={() => handleDelete(service)}
                          >
                            <Trash2 className="size-3.5" />
                          </TableActionButton>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
          {!loading && filtered.length > 0 ? (
            <TablePagination
              total={filtered.length}
              limit={limit}
              offset={offset}
              onPageChange={setOffset}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setOffset(0);
              }}
              className="border-t px-4 py-3"
            />
          ) : null}
        </CardContent>
      </Card>

      {canManageServices ? (
        <>
          {/* Add / Edit Dialog */}
          <ServiceFormDialog
            open={formOpen}
            onOpenChange={setFormOpen}
            service={selectedService}
            existingCodes={services.map((s) => s.code)}
            onSuccess={() => {
              setNotice(
                selectedService
                  ? `Service "${selectedService.name}" updated successfully.`
                  : 'New billing service registered successfully.',
              );
              void loadServices();
            }}
          />

          {/* Delete / Archive Confirmation Dialog */}
          <DeleteServiceDialog
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            service={serviceToDelete}
            onSuccess={(msg) => {
              setNotice(msg);
              void loadServices();
            }}
          />

          {/* Toggle Active Confirmation Dialog */}
          <ConfirmActionDialog
            open={serviceToToggle !== null}
            onOpenChange={(open) => {
              if (!open) setServiceToToggle(null);
            }}
            title={
              serviceToToggle?.active
                ? `Deactivate "${serviceToToggle.name}"?`
                : `Activate "${serviceToToggle?.name ?? 'service'}"?`
            }
            description={
              serviceToToggle?.active
                ? 'This service will be hidden from cashier POS and new invoices.'
                : 'This service will become available for cashier POS and invoices.'
            }
            confirmLabel={serviceToToggle?.active ? 'Deactivate' : 'Activate'}
            tone={serviceToToggle?.active ? 'destructive' : 'default'}
            busy={toggleBusy}
            onConfirm={confirmToggleActive}
          />
        </>
      ) : null}
    </div>
  );
}
