import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Pencil, Plus, Power, Search, Tag, Trash2 } from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AddBrandDialog } from '@/features/inventory/components/add-brand-dialog';
import { AddStockItemDialog } from '@/features/inventory/components/add-stock-item-dialog';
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

  const { data: itemsData, isLoading, error } = useQuery({
    queryKey: ['inventory-stock-items', search],
    queryFn: () => {
      const qs = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      return api<{ items: StockItem[] }>(`/clinic/inventory/stock-items${qs}`);
    },
  });

  const brands = brandsData?.items ?? [];
  const items = itemsData?.items ?? [];

  const filteredBrands = brands.filter((brand) => {
    if (brandStatusFilter === 'active' && !brand.active) return false;
    if (brandStatusFilter === 'inactive' && brand.active) return false;
    const q = brandSearch.trim().toLowerCase();
    if (q && !brand.name.toLowerCase().includes(q)) return false;
    return true;
  });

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
            Stock Items ({items.length})
          </TabsTrigger>
          <TabsTrigger value="brands" className="gap-1.5">
            <Tag className="h-4 w-4" />
            Brands ({brands.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Boxes className="h-4 w-4 text-muted-foreground" />
                Stock Items ({items.length})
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
                    items.map((item) => (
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
                            size="sm"
                            onClick={() => {
                              setEditingItem(item);
                              setAddItemOpen(true);
                            }}
                          >
                            <Pencil className="mr-1 h-4 w-4" />
                            Edit
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="brands">
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base">
                <Tag className="h-4 w-4 text-muted-foreground" />
                Registered Brands ({filteredBrands.length})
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
                    <TableHead className="text-right">Linked Stock Items</TableHead>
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
                    filteredBrands.map((brand) => (
                      <TableRow key={brand.id}>
                        <TableCell className="font-medium">{brand.name}</TableCell>
                        <TableCell className="text-right">{brand.itemsCount ?? 0}</TableCell>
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
            ? `Are you sure you want to deactivate "${brandToToggle?.name ?? ''}"? Deactivated brands will be hidden when adding new stock items.`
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
