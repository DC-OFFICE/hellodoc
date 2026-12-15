import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, Pencil, Plus, Power, Search, Tag, Trash2, Wallet } from 'lucide-react';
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
import type { StockBrand, StockItem } from '@/features/inventory/types';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';

export function StockMasterPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [brandSearch, setBrandSearch] = useState('');
  const [brandStatusFilter, setBrandStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [addBrandOpen, setAddBrandOpen] = useState(false);
  const [addItemOpen, setAddItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);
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
    queryKey: ['inventory-stock-items', search],
    queryFn: () => {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      return api<{ items: StockItem[] }>(`/clinic/inventory/stock-items${qs}`);
    },
  });

  const brands = brandsData?.items ?? [];
  const items = itemsData?.items ?? [];
  const allItems = allItemsData?.items ?? items;

  const summary = useMemo(() => {
    const activeItems = allItems.filter((i) => i.active).length;
    const inactiveItems = allItems.length - activeItems;
    const outOfStock = allItems.filter((i) => i.active && i.currentStock <= 0).length;
    const inStock = allItems.filter((i) => i.active && i.currentStock > 0).length;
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

  const itemsPager = useClientPagination(items);
  const brandsPager = useClientPagination(filteredBrands);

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
            summary.outOfStock > 0
              ? 'border-amber-500/25 bg-linear-to-br from-amber-500/10 via-card to-card'
              : 'border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card',
          )}
        >
          <CardContent className="flex items-center gap-3.5 p-4">
            <div
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-xl',
                summary.outOfStock > 0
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
                  summary.outOfStock > 0
                    ? 'font-medium text-amber-600 dark:text-amber-400'
                    : 'text-muted-foreground',
                )}
              >
                {summary.inStock} in stock · {summary.outOfStock} out of stock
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

      <Tabs defaultValue="items" className="space-y-4">
        <TabsList>
          <TabsTrigger value="items" className="gap-1.5">
            <Boxes className="h-4 w-4" />
            Stock Items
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
              <div className="relative w-full sm:w-72">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-8"
                  placeholder="Search item, brand, unit..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </CardHeader>

            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Brand</TableHead>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Measurement Type</TableHead>
                    <TableHead className="text-right">Buying Price (LKR)</TableHead>
                    <TableHead className="text-right">Selling Price (LKR)</TableHead>
                    <TableHead className="text-right">Stock Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        Loading stock master...
                      </TableCell>
                    </TableRow>
                  ) : items.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No stock items registered yet. Add a brand first, then add stock items.
                      </TableCell>
                    </TableRow>
                  ) : (
                    itemsPager.pagedItems.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Badge tone="info">{item.brandName}</Badge>
                        </TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.measurementType}</TableCell>
                        <TableCell className="text-right font-mono">{item.buyingPrice}</TableCell>
                        <TableCell className="text-right font-mono">{item.sellingPrice}</TableCell>
                        <TableCell className="text-right font-mono font-semibold">
                          {item.currentStock}
                        </TableCell>
                        <TableCell className="text-right">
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
                        </TableCell>
                      </TableRow>
                    ))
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
    </div>
  );
}
