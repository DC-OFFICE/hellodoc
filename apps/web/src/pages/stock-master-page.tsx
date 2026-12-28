import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, CalendarClock, Layers, Pencil, Plus, Power, Search, Tag, Trash2, Wallet } from 'lucide-react';
import { cn, formatCompactMoney } from '@/lib/utils';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddBrandDialog } from '@/features/inventory/components/add-brand-dialog';
import { AddStockItemDialog } from '@/features/inventory/components/add-stock-item-dialog';
import { useClientPagination } from '@/features/inventory/hooks/use-pagination';
import {
  STOCK_ITEM_CATEGORIES,
  type ExpiryAlertItem,
  type ExpiryAlertsResponse,
  type StockBrand,
  type StockItem,
  type StockItemCategory,
} from '@/features/inventory/types';
import { api, ApiError } from '@/lib/api';
import { useClinicAuth } from '@/lib/auth';
import { notify } from '@/lib/notify';

function daysUntilDate(dateStr: string): number {
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = dateStr.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function StockMasterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useClinicAuth();
  const isManager = user?.role === 'clinic_manager';
  const [activeTab, setActiveTab] = useState<'items' | 'expiry' | 'brands'>('items');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | StockItemCategory>('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [expiryFilter, setExpiryFilter] = useState<'all' | 'expired' | '30' | '60' | '90'>('all');
  const [brandSearch, setBrandSearch] = useState('');
  const [brandStatusFilter, setBrandStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [addBrandOpen, setAddBrandOpen] = useState(false);
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
  const [alertToWriteOff, setAlertToWriteOff] = useState<ExpiryAlertItem | null>(null);
  const [writingOffAlert, setWritingOffAlert] = useState(false);
  const [brandToDelete, setBrandToDelete] = useState<StockBrand | null>(null);
  const [deletingBrand, setDeletingBrand] = useState(false);
  const [brandToToggle, setBrandToToggle] = useState<StockBrand | null>(null);
  const [togglingBrand, setTogglingBrand] = useState(false);

  const { data: brandsData } = useQuery({
    queryKey: ['inventory-brands'],
    queryFn: () => api<{ items: StockBrand[] }>('/clinic/inventory/brands'),
  });

  const { data: allItemsData } = useQuery({
    queryKey: ['inventory-stock-items', ''],
    queryFn: () => api<{ items: StockItem[] }>('/clinic/inventory/stock-items'),
  });

  const { data: itemsData, isLoading, error } = useQuery({
    queryKey: ['inventory-stock-items', search, categoryFilter],
    queryFn: () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      return api<{ items: StockItem[] }>(`/clinic/inventory/stock-items${qs}`);
    },
  });

  const { data: expiryData, isLoading: expiryLoading } = useQuery({
    queryKey: ['inventory-expiry-alerts'],
    queryFn: () => api<ExpiryAlertsResponse>('/clinic/inventory/expiry-alerts?days=90'),
  });

  const brands = brandsData?.items ?? [];
  const items = itemsData?.items ?? [];
  const allItems = allItemsData?.items ?? items;

  const summary = useMemo(() => {
    const activeItems = allItems.filter((i) => i.active).length;
    const inactiveItems = allItems.length - activeItems;
    const outOfStock = allItems.filter((i) => i.active && (i.sellableStock ?? i.currentStock) <= 0).length;
    const lowStock = allItems.filter((i) => i.active && i.isLowStock).length;
    const inStock = allItems.filter((i) => i.active && (i.sellableStock ?? i.currentStock) > 0).length;
    const activeBrands = brands.filter((b) => b.active).length;
    const inactiveBrands = brands.length - activeBrands;
    const buyingValue = allItems.reduce(
      (sum, i) => sum + Number(i.buyingPrice || 0) * Number(i.currentStock || 0),
      0,
    );
    const sellingValue = allItems.reduce(
      (sum, i) => sum + Number(i.sellingPrice || 0) * Number(i.currentStock || 0),
      0,
    );
    return {
      totalItems: allItems.length,
      activeItems,
      inactiveItems,
      outOfStock,
      lowStock,
      inStock,
      totalBrands: brands.length,
      activeBrands,
      inactiveBrands,
      buyingValueRaw: buyingValue,
      sellingValueRaw: sellingValue,
      buyingValue: buyingValue.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      sellingValue: sellingValue.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    };
  }, [allItems, brands]);

  const filteredBrands = brands.filter((brand) => {
    if (brandStatusFilter === 'active' && !brand.active) return false;
    if (brandStatusFilter === 'inactive' && brand.active) return false;
    const q = brandSearch.trim().toLowerCase();
    if (q && !brand.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const displayedItems = useMemo(
    () => (lowStockOnly ? items.filter((i) => i.isLowStock) : items),
    [items, lowStockOnly],
  );

  const itemsPager = useClientPagination(displayedItems);
  const brandsPager = useClientPagination(filteredBrands);

  const filteredExpiryAlerts = useMemo(() => {
    if (!expiryData) return [];
    if (expiryFilter === 'expired') return expiryData.expired;
    if (expiryFilter === '30') return expiryData.buckets.within30Days;
    if (expiryFilter === '60') return expiryData.buckets.within60Days;
    if (expiryFilter === '90') return expiryData.buckets.within90Days;
    return [...expiryData.expired, ...expiryData.expiringSoon];
  }, [expiryData, expiryFilter]);

  const expiryPager = useClientPagination(filteredExpiryAlerts);

  const handleWriteOffAlert = async () => {
    if (!alertToWriteOff) return;
    setWritingOffAlert(true);
    try {
      await api(`/clinic/inventory/batches/${alertToWriteOff.id}/write-off`, {
        method: 'POST',
        toast: false,
        json: { reason: 'Expired stock write-off' },
      });
      notify.success(`Batch ${alertToWriteOff.batchNumber} written off`);
      setAlertToWriteOff(null);
      void queryClient.invalidateQueries({ queryKey: ['inventory-expiry-alerts'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-stock-items'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-stock-item-batches'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-stock-ledger'] });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to write off batch');
    } finally {
      setWritingOffAlert(false);
    }
  };

  const handleDeleteBrand = async () => {
    if (!brandToDelete) return;
    setDeletingBrand(true);
    try {
      await api(`/clinic/inventory/brands/${brandToDelete.id}`, {
        method: 'DELETE',
        toast: false,
      });
      notify.success(`Brand "${brandToDelete.name}" deleted`);
      setBrandToDelete(null);
      void queryClient.invalidateQueries({ queryKey: ['inventory-brands'] });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to delete brand');
    } finally {
      setDeletingBrand(false);
    }
  };

  const handleToggleBrandActive = async () => {
    if (!brandToToggle) return;
    setTogglingBrand(true);
    try {
      const action = brandToToggle.active ? 'deactivate' : 'activate';
      await api(`/clinic/inventory/brands/${brandToToggle.id}/${action}`, {
        method: 'POST',
        toast: false,
      });
      notify.success(
        brandToToggle.active
          ? `Brand "${brandToToggle.name}" deactivated`
          : `Brand "${brandToToggle.name}" activated`,
      );
      setBrandToToggle(null);
      void queryClient.invalidateQueries({ queryKey: ['inventory-brands'] });
      void queryClient.invalidateQueries({ queryKey: ['inventory-stock-items'] });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to update brand status');
    } finally {
      setTogglingBrand(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Stock Master Manager</h1>
          <p className="text-sm text-muted-foreground">
            Register brands and stock items. Initial stock starts at 0 and increases via GRNs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setAddBrandOpen(true)}>
            <Tag className="mr-2 h-4 w-4" />
            Add Brand
          </Button>
          <Button
            onClick={() => {
              setEditingItem(null);
              setAddItemOpen(true);
            }}
          >
            <Plus className="mr-2 h-4 w-4" />
            Add Stock Item
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="shadow-none border-sky-500/25 bg-linear-to-br from-sky-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Boxes className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground">Total Stock Items</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {summary.totalItems.toLocaleString()}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {summary.activeItems} active · {summary.inactiveItems} inactive
              </p>
            </div>
          </CardContent>
        </Card>

        <Card
          className={cn(
            'shadow-none',
            summary.outOfStock > 0 || summary.lowStock > 0
              ? 'border-amber-500/25 bg-linear-to-br from-amber-500/10 via-card to-card'
              : 'border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card',
          )}
        >
          <CardContent className="flex items-center gap-3.5 p-4">
            <div
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-xl',
                summary.outOfStock > 0 || summary.lowStock > 0
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
              )}
            >
              <AlertTriangle className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground">Stock Availability</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {summary.inStock.toLocaleString()}
              </p>
              <p
                className={cn(
                  'mt-0.5 truncate text-[11px]',
                  summary.outOfStock > 0 || summary.lowStock > 0
                    ? 'font-medium text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground',
                )}
              >
                {summary.lowStock} low stock · {summary.outOfStock} out of stock
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border-purple-500/25 bg-linear-to-br from-purple-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <Tag className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground">Registered Brands</p>
              <p className="mt-0.5 text-2xl font-bold tracking-tight text-foreground tabular-nums">
                {summary.totalBrands.toLocaleString()}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                {summary.activeBrands} active · {summary.inactiveBrands} inactive
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card">
          <CardContent className="flex items-center gap-3.5 p-4">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Wallet className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-muted-foreground">Inventory Value</p>
              <p
                className="mt-0.5 truncate text-2xl font-bold tracking-tight text-foreground tabular-nums"
                title={`LKR ${summary.buyingValue}`}
              >
                LKR {formatCompactMoney(summary.buyingValueRaw)}
              </p>
              <p
                className="mt-0.5 truncate text-[11px] text-muted-foreground"
                title={`Selling: LKR ${summary.sellingValue}`}
              >
                Selling: LKR {formatCompactMoney(summary.sellingValueRaw)}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>
            {error instanceof ApiError ? error.message : 'Failed to load stock items'}
          </AlertDescription>
        </Alert>
      )}

      {summary.lowStock > 0 && (
        <Alert className="flex flex-col gap-2 border-amber-500/30 bg-amber-500/5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <AlertDescription>
              <span className="font-semibold">{summary.lowStock} stock item(s)</span> have reached
              or dropped below their reorder level.
            </AlertDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setActiveTab('items');
              setLowStockOnly((prev) => !prev);
            }}
          >
            {lowStockOnly ? 'Show All Items' : 'View Low Stock Items'}
          </Button>
        </Alert>
      )}

      {expiryData && (expiryData.summary.expiredCount > 0 || expiryData.summary.within30DaysCount > 0) && (
        <Alert
          variant={expiryData.summary.expiredCount > 0 ? 'destructive' : 'default'}
          className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-4 w-4 shrink-0" />
            <AlertDescription className="block">
              {expiryData.summary.expiredCount > 0 && (
                <span className="font-semibold">
                  {expiryData.summary.expiredCount} expired batch(es)
                </span>
              )}
              {expiryData.summary.expiredCount > 0 && expiryData.summary.within30DaysCount > 0 && ' and '}
              {expiryData.summary.within30DaysCount > 0 && (
                <span className="font-semibold">
                  {expiryData.summary.within30DaysCount} batch(es) expiring within 30 days
                </span>
              )}
              {' '}require attention.
            </AlertDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="shrink-0 self-start sm:self-auto"
            onClick={() => setActiveTab('expiry')}
          >
            View Expiry Alerts
          </Button>
        </Alert>
      )}

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as 'items' | 'expiry' | 'brands')}
        className="space-y-4"
      >
        <TabsList>
          <TabsTrigger value="items" className="gap-1.5">
            <Boxes className="h-4 w-4" />
            Stock Items
          </TabsTrigger>
          <TabsTrigger value="expiry" className="gap-1.5">
            <CalendarClock className="h-4 w-4" />
            Expiry Alerts
            {expiryData && expiryData.summary.totalAlertCount > 0 && (
              <Badge
                tone={expiryData.summary.expiredCount > 0 ? 'failed' : 'pending'}
                className="ml-1 px-1.5 py-0 text-[10px]"
              >
                {expiryData.summary.totalAlertCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="brands" className="gap-1.5">
            <Tag className="h-4 w-4" />
            Brands
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Boxes className="h-4 w-4 text-muted-foreground" />
                Stock Items
              </CardTitle>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search item, brand, unit..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <Select
                  value={categoryFilter}
                  onValueChange={(v) => setCategoryFilter(v as 'all' | StockItemCategory)}
                >
                  <SelectTrigger className="w-full sm:w-44">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {STOCK_ITEM_CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  size="sm"
                  variant={lowStockOnly ? 'default' : 'outline'}
                  onClick={() => setLowStockOnly((prev) => !prev)}
                  className="shrink-0"
                >
                  <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
                  Low Stock ({summary.lowStock})
                </Button>
              </div>
            </CardHeader>

            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Measurement Type</TableHead>
                    <TableHead className="text-right">Buying Price (LKR)</TableHead>
                    <TableHead className="text-right">Selling Price (LKR)</TableHead>
                    <TableHead>Nearest Expiry</TableHead>
                    <TableHead className="text-right">Stock Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                        Loading stock master...
                      </TableCell>
                    </TableRow>
                  ) : displayedItems.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="h-24 text-center text-muted-foreground">
                        {lowStockOnly
                          ? 'No items are currently below their reorder level.'
                          : 'No stock items registered yet. Add a brand first, then add stock items.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsPager.pagedItems.map((item) => {
                      const days = item.nearestExpiryDate
                        ? daysUntilDate(item.nearestExpiryDate)
                        : null;
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Badge tone="info">{item.brandName}</Badge>
                          </TableCell>
                          <TableCell>
                            <Badge tone={item.category === 'LAB_CONSUMABLE' ? 'violet' : 'default'}>
                              {item.category === 'LAB_CONSUMABLE' ? 'Lab Consumable' : 'Medicine'}
                            </Badge>
                          </TableCell>
                          <TableCell className="font-medium">{item.name}</TableCell>
                          <TableCell>{item.measurementType}</TableCell>
                          <TableCell className="text-right font-mono">{item.buyingPrice}</TableCell>
                          <TableCell className="text-right font-mono">{item.sellingPrice}</TableCell>
                          <TableCell>
                            {item.nearestExpiryDate && days !== null ? (
                              <Badge
                                tone={days < 0 ? 'failed' : days <= 30 ? 'pending' : 'active'}
                              >
                                {days < 0
                                  ? `Expired (${item.nearestExpiryDate})`
                                  : days <= 30
                                    ? `${item.nearestExpiryDate} (${days}d)`
                                    : item.nearestExpiryDate}
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                          <TableCell className="text-right font-mono font-semibold">
                            <div className="flex items-center justify-end gap-1.5">
                              {item.isLowStock && (
                                <Badge tone="pending" className="text-[10px]">
                                  Low
                                </Badge>
                              )}
                              <span>{item.currentStock}</span>
                            </div>
                            {item.sellableStock !== undefined &&
                              item.sellableStock !== item.currentStock && (
                                <div className="text-[11px] font-normal text-amber-600 dark:text-amber-400">
                                  Sellable: {item.sellableStock}
                                </div>
                              )}
                            {(item.reorderLevel ?? 0) > 0 && (
                              <div className="text-[11px] font-normal text-muted-foreground">
                                Reorder ≤ {item.reorderLevel}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                title="View Batches"
                                aria-label="View Batches"
                                onClick={() => navigate(`/inventory/stock-master/${item.id}/batches`)}
                              >
                                <Layers className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                title="Edit"
                                aria-label="Edit"
                                onClick={() => {
                                  setEditingItem(item);
                                  setAddItemOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
              <div className="mt-4 border-t border-border/70 pt-3">
                <TablePagination
                  total={itemsPager.total}
                  limit={itemsPager.limit}
                  offset={itemsPager.offset}
                  onPageChange={itemsPager.setOffset}
                  onLimitChange={itemsPager.onLimitChange}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="expiry">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarClock className="h-4 w-4 text-muted-foreground" />
                Expiry Alerts (90-Day Window)
              </CardTitle>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: 'all', label: `All (${expiryData?.summary.totalAlertCount ?? 0})` },
                  { key: 'expired', label: `Expired (${expiryData?.summary.expiredCount ?? 0})` },
                  { key: '30', label: `≤ 30 Days (${expiryData?.summary.within30DaysCount ?? 0})` },
                  { key: '60', label: `31–60 Days (${expiryData?.summary.within60DaysCount ?? 0})` },
                  { key: '90', label: `61–90 Days (${expiryData?.summary.within90DaysCount ?? 0})` },
                ].map((opt) => (
                  <Button
                    key={opt.key}
                    type="button"
                    size="sm"
                    variant={expiryFilter === opt.key ? 'default' : 'outline'}
                    onClick={() => setExpiryFilter(opt.key as typeof expiryFilter)}
                  >
                    {opt.label}
                  </Button>
                ))}
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Brand</TableHead>
                    <TableHead>Batch No</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Remaining Qty</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expiryLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        Loading expiry alerts...
                      </TableCell>
                    </TableRow>
                  ) : filteredExpiryAlerts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No batches match this expiry filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    expiryPager.pagedItems.map((alert) => (
                      <TableRow key={alert.id}>
                        <TableCell className="font-medium">
                          {alert.itemName}{' '}
                          <span className="text-xs text-muted-foreground">
                            ({alert.measurementType})
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge tone="info">{alert.brandName}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{alert.batchNumber}</TableCell>
                        <TableCell className="font-mono text-xs">{alert.expiryDate}</TableCell>
                        <TableCell>
                          {alert.daysUntilExpiry < 0 ? (
                            <Badge tone="failed">
                              Expired ({Math.abs(alert.daysUntilExpiry)}d ago)
                            </Badge>
                          ) : alert.daysUntilExpiry <= 30 ? (
                            <Badge tone="pending">
                              {alert.daysUntilExpiry === 0
                                ? 'Expires Today'
                                : `${alert.daysUntilExpiry}d left`}
                            </Badge>
                          ) : (
                            <Badge tone="info">{alert.daysUntilExpiry}d left</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold">
                          {alert.remainingQty}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 px-2 text-xs"
                              onClick={() => navigate(`/inventory/stock-master/${alert.stockItemId}/batches`)}
                            >
                              Batches
                            </Button>
                            {isManager && alert.daysUntilExpiry < 0 && (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                className="h-7 px-2 text-xs"
                                onClick={() => setAlertToWriteOff(alert)}
                              >
                                Write Off
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <div className="mt-4 border-t border-border/70 pt-3">
                <TablePagination
                  total={expiryPager.total}
                  limit={expiryPager.limit}
                  offset={expiryPager.offset}
                  onPageChange={expiryPager.setOffset}
                  onLimitChange={expiryPager.onLimitChange}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="brands">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Tag className="h-4 w-4 text-muted-foreground" />
                Registered Brands
              </CardTitle>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative w-full sm:w-56">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    placeholder="Search brand..."
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                  />
                </div>
                <Select
                  value={brandStatusFilter}
                  onValueChange={(v) => setBrandStatusFilter(v as 'all' | 'active' | 'inactive')}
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
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand Name</TableHead>
                    <TableHead className="text-center">Linked Stock Items</TableHead>
                    <TableHead>Created Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBrands.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        {brands.length === 0
                          ? 'No brands registered yet. Click "Add Brand" to register one.'
                          : 'No brands match your search or filter.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    brandsPager.pagedItems.map((brand) => (
                      <TableRow key={brand.id}>
                        <TableCell className="font-medium">{brand.name}</TableCell>
                        <TableCell className="text-center font-mono">{brand.itemsCount ?? 0}</TableCell>
                        <TableCell>
                          {new Date(brand.createdAt).toLocaleDateString('en-LK', {
                            year: 'numeric',
                            month: 'short',
                            day: '2-digit',
                          })}
                        </TableCell>
                        <TableCell>
                          <Badge tone={brand.active ? 'active' : 'suspended'}>
                            {brand.active ? 'Active' : 'Inactive'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className={
                                brand.active
                                  ? 'h-8 w-8 text-destructive hover:text-destructive'
                                  : 'h-8 w-8 text-emerald-600 hover:text-emerald-700'
                              }
                              title={brand.active ? 'Deactivate brand' : 'Activate brand'}
                              aria-label={brand.active ? 'Deactivate brand' : 'Activate brand'}
                              onClick={() => setBrandToToggle(brand)}
                            >
                              <Power className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              disabled={(brand.itemsCount ?? 0) > 0}
                              title={
                                (brand.itemsCount ?? 0) > 0
                                  ? 'Cannot delete a brand with linked stock items'
                                  : 'Delete brand'
                              }
                              aria-label="Delete brand"
                              onClick={() => setBrandToDelete(brand)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
              <div className="mt-4 border-t border-border/70 pt-3">
                <TablePagination
                  total={brandsPager.total}
                  limit={brandsPager.limit}
                  offset={brandsPager.offset}
                  onPageChange={brandsPager.setOffset}
                  onLimitChange={brandsPager.onLimitChange}
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AddBrandDialog
        open={addBrandOpen}
        onOpenChange={setAddBrandOpen}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-brands'] });
        }}
      />

      <AddStockItemDialog
        open={addItemOpen}
        onOpenChange={(open) => {
          setAddItemOpen(open);
          if (!open) setEditingItem(null);
        }}
        brands={brands}
        item={editingItem}
        onOpenAddBrand={() => setAddBrandOpen(true)}
        onSuccess={() => {
          void queryClient.invalidateQueries({ queryKey: ['inventory-stock-items'] });
          void queryClient.invalidateQueries({ queryKey: ['inventory-brands'] });
        }}
      />

      <ConfirmActionDialog
        open={Boolean(brandToDelete)}
        onOpenChange={(open) => {
          if (!open) setBrandToDelete(null);
        }}
        title="Delete Brand"
        description={`Are you sure you want to delete "${brandToDelete?.name ?? ''}"?`}
        confirmLabel="Delete"
        tone="destructive"
        busy={deletingBrand}
        onConfirm={handleDeleteBrand}
      />

      <ConfirmActionDialog
        open={Boolean(brandToToggle)}
        onOpenChange={(open) => {
          if (!open) setBrandToToggle(null);
        }}
        title={brandToToggle?.active ? 'Deactivate Brand' : 'Activate Brand'}
        description={
          brandToToggle?.active
            ? `Are you sure you want to deactivate "${brandToToggle?.name ?? ''}"?`
            : `Reactivate "${brandToToggle?.name ?? ''}" so it can be selected when adding stock items?`
        }
        confirmLabel={brandToToggle?.active ? 'Deactivate' : 'Activate'}
        tone={brandToToggle?.active ? 'destructive' : 'default'}
        busy={togglingBrand}
        onConfirm={handleToggleBrandActive}
      />

      <ConfirmActionDialog
        open={Boolean(alertToWriteOff)}
        onOpenChange={(open) => {
          if (!open) setAlertToWriteOff(null);
        }}
        title="Write Off Expired Batch"
        description={
          alertToWriteOff
            ? `Write off ${alertToWriteOff.remainingQty} ${alertToWriteOff.measurementType} of "${alertToWriteOff.itemName}" (Batch ${alertToWriteOff.batchNumber}, Expired ${alertToWriteOff.expiryDate})?`
            : ''
        }
        confirmLabel="Write Off Stock"
        tone="destructive"
        busy={writingOffAlert}
        onConfirm={handleWriteOffAlert}
      />
    </div>
  );
}
