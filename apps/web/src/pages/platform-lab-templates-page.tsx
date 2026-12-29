import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlaskConical, Pencil, Plus, Power, Search, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';

type LabTemplateItem = {
  id: string;
  itemName: string;
  measurementType: string;
  defaultQuantity: number;
  sortOrder: number;
};

type LabServiceTemplate = {
  id: string;
  serviceCode: string;
  name: string;
  defaultSellingPrice: string;
  active: boolean;
  items: LabTemplateItem[];
};

type TemplatesResponse = {
  items: LabServiceTemplate[];
  total: number;
  limit: number;
  offset: number;
  activeCount: number;
  inactiveCount: number;
  totalAll: number;
};

type DraftItem = {
  key: string;
  itemName: string;
  measurementType: string;
  defaultQuantity: string;
};

function makeKey() {
  return Math.random().toString(36).slice(2, 10);
}

const MEASUREMENT_TYPES = ['PCS', 'ML', 'MG', 'G', 'L', 'BOX', 'PACK'] as const;

function normalizeCatalogName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLowerCase();
}

function buildLabCodeTag(name: string): string {
  const rawWords = name
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const filler = new Set(['TEST', 'TESTS', 'ASSAY', 'CHECK']);
  const words =
    rawWords.length > 1 && filler.has(rawWords[rawWords.length - 1])
      ? rawWords.slice(0, -1)
      : rawWords;

  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 4);
  if (words.length === 2) return `${words[0].slice(0, 2)}${words[1].slice(0, 2)}`;
  return words
    .slice(0, 4)
    .map((w) => w[0])
    .join('');
}

function generateServiceCode(name: string, existingCodes: Set<string>): string {
  const tag = buildLabCodeTag(name);
  if (!tag) return '';
  let seq = 1;
  while (existingCodes.has(`lab-${tag.toLowerCase()}-${String(seq).padStart(3, '0')}`)) {
    seq += 1;
  }
  return `LAB-${tag}-${String(seq).padStart(3, '0')}`;
}

export function PlatformLabTemplatesPage() {
  const [items, setItems] = useState<LabServiceTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState({ totalAll: 0, active: 0, inactive: 0 });
  const [limit, setLimit] = useState(12);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<LabServiceTemplate | null>(null);
  const [serviceCode, setServiceCode] = useState('');
  const [codeManuallyEdited, setCodeManuallyEdited] = useState(false);
  const [name, setName] = useState('');
  const [defaultSellingPrice, setDefaultSellingPrice] = useState('0');
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [allTemplates, setAllTemplates] = useState<LabServiceTemplate[]>([]);
  const [confirmDeactivate, setConfirmDeactivate] = useState<LabServiceTemplate | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQ(q.trim());
      setOffset(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit: String(limit),
        offset: String(offset),
      });
      if (debouncedQ) params.set('q', debouncedQ);
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      const data = await api<TemplatesResponse>(`/platform/lab-templates?${params}`);
      setItems(data.items);
      setTotal(data.total);
      setCounts({
        totalAll: data.totalAll ?? 0,
        active: data.activeCount ?? 0,
        inactive: data.inactiveCount ?? 0,
      });
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to load lab templates');
    } finally {
      setLoading(false);
    }
  }, [limit, offset, debouncedQ, statusFilter]);

  const loadAllForValidation = useCallback(async () => {
    try {
      const collected: LabServiceTemplate[] = [];
      let pageOffset = 0;
      const pageSize = 100;
      while (true) {
        const res = await api<TemplatesResponse>(
          `/platform/lab-templates?limit=${pageSize}&offset=${pageOffset}`,
        );
        collected.push(...res.items);
        if (collected.length >= res.total || res.items.length < pageSize) break;
        pageOffset += pageSize;
      }
      setAllTemplates(collected);
    } catch {
      // Fall back to current page items if full fetch fails
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const existingTemplates = useMemo(() => {
    return allTemplates.length > 0 ? allTemplates : items;
  }, [allTemplates, items]);

  const existingCodeSet = useMemo(() => {
    const set = new Set<string>();
    for (const t of existingTemplates) {
      if (editing && t.id === editing.id) continue;
      set.add(t.serviceCode.trim().toLowerCase());
    }
    return set;
  }, [existingTemplates, editing]);

  const existingNameSet = useMemo(() => {
    const set = new Set<string>();
    for (const t of existingTemplates) {
      if (editing && t.id === editing.id) continue;
      set.add(normalizeCatalogName(t.name));
    }
    return set;
  }, [existingTemplates, editing]);

  const codeDuplicateError = useMemo(() => {
    const normalized = serviceCode.trim().toLowerCase();
    if (!normalized) return null;
    if (existingCodeSet.has(normalized)) {
      return 'This service code already exists.';
    }
    return null;
  }, [serviceCode, existingCodeSet]);

  const nameDuplicateError = useMemo(() => {
    const normalized = normalizeCatalogName(name);
    if (!normalized) return null;
    if (existingNameSet.has(normalized)) {
      return 'A lab service template with this name already exists.';
    }
    return null;
  }, [name, existingNameSet]);

  const openCreate = () => {
    setEditing(null);
    setServiceCode('');
    setCodeManuallyEdited(false);
    setName('');
    setDefaultSellingPrice('0');
    setDraftItems([{ key: makeKey(), itemName: '', measurementType: 'PCS', defaultQuantity: '1' }]);
    setDialogOpen(true);
    void loadAllForValidation();
  };

  const openEdit = (tpl: LabServiceTemplate) => {
    setEditing(tpl);
    setServiceCode(tpl.serviceCode);
    setCodeManuallyEdited(true);
    setName(tpl.name);
    setDefaultSellingPrice(String(Number(tpl.defaultSellingPrice)));
    setDraftItems(
      tpl.items.map((i) => ({
        key: makeKey(),
        itemName: i.itemName,
        measurementType: i.measurementType || 'PCS',
        defaultQuantity: String(i.defaultQuantity),
      })),
    );
    setDialogOpen(true);
    void loadAllForValidation();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceCode.trim() || !name.trim()) {
      notify.error('Service code and test name are required');
      return;
    }
    if (codeDuplicateError || nameDuplicateError) {
      return;
    }
    const price = Number(defaultSellingPrice);
    if (!Number.isFinite(price) || price < 0) {
      notify.error('Default selling price cannot be negative');
      return;
    }

    const normalizedItems: {
      itemName: string;
      measurementType: string;
      defaultQuantity: number;
    }[] = [];

    for (const row of draftItems) {
      if (!row.itemName.trim()) {
        notify.error('Every item row must have an item name');
        return;
      }
      const qty = Number(row.defaultQuantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        notify.error('Item quantity must be greater than 0');
        return;
      }
      normalizedItems.push({
        itemName: row.itemName.trim(),
        measurementType: row.measurementType.trim() || 'PCS',
        defaultQuantity: qty,
      });
    }

    const payload = {
      serviceCode: serviceCode.trim().toUpperCase(),
      name: name.trim(),
      defaultSellingPrice: price,
      items: normalizedItems,
    };

    setSubmitting(true);
    try {
      if (editing) {
        await api(`/platform/lab-templates/${editing.id}`, {
          method: 'PATCH',
          json: payload,
        });
        notify.success('Lab service template updated');
      } else {
        await api('/platform/lab-templates', {
          method: 'POST',
          json: payload,
        });
        notify.success('Lab service template created');
      }
      setDialogOpen(false);
      await load();
      void loadAllForValidation();
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to save lab service template');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (tpl: LabServiceTemplate) => {
    setBusyId(tpl.id);
    try {
      await api(`/platform/lab-templates/${tpl.id}`, {
        method: 'PATCH',
        json: { active: !tpl.active },
      });
      notify.success(tpl.active ? 'Template deactivated' : 'Template activated');
      setConfirmDeactivate(null);
      await load();
      void loadAllForValidation();
    } catch (err) {
      notify.error(err instanceof ApiError ? err.message : 'Failed to update template status');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Lab Service Templates</h1>
          <p className="text-sm text-muted-foreground">
            Seed standard lab tests and required consumables for all clinics. Clinics can customize
            prices and link items to their own stock.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Add Lab Template
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Total Templates</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{counts.totalAll}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Active (Auto-synced)</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.active}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-muted-foreground">Inactive</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-muted-foreground">
              {counts.inactive}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4 text-muted-foreground" />
            Standard Lab Services
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search code or name..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setOffset(0);
              }}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Test Name</TableHead>
                <TableHead>Required Items</TableHead>
                <TableHead className="text-right">Default Price (LKR)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    Loading lab templates...
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                    No lab templates found.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((tpl) => (
                  <TableRow key={tpl.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">
                      {tpl.serviceCode}
                    </TableCell>
                    <TableCell className="max-w-[220px] whitespace-normal font-medium">
                      {tpl.name}
                    </TableCell>
                    <TableCell className="max-w-md whitespace-normal text-xs text-muted-foreground">
                      {tpl.items.length === 0 ? (
                        'No items'
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {tpl.items.map((i) => (
                            <span
                              key={i.id}
                              className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-foreground/80"
                            >
                              {i.itemName} ({i.defaultQuantity} {i.measurementType})
                            </span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right font-mono">
                      {tpl.defaultSellingPrice}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge tone={tpl.active ? 'active' : 'suspended'}>
                        {tpl.active ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title="Edit"
                          onClick={() => openEdit(tpl)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={busyId === tpl.id}
                          title={tpl.active ? 'Deactivate' : 'Activate'}
                          onClick={() => {
                            if (tpl.active) {
                              setConfirmDeactivate(tpl);
                            } else {
                              void handleToggleActive(tpl);
                            }
                          }}
                        >
                          <Power className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="mt-4">
            <TablePagination
              total={total}
              limit={limit}
              offset={offset}
              onPageChange={(nextOffset) => setOffset(nextOffset)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setOffset(0);
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Edit Lab Service Template' : 'Add Lab Service Template'}
            </DialogTitle>
            <DialogDescription>
              Define the standard test and required consumables. Clinics receive active templates
              automatically and can link items to their own stock.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tpl-name">Test Name</Label>
                <Input
                  id="tpl-name"
                  placeholder="Full Blood Count (FBC / CBC)"
                  value={name}
                  className={
                    nameDuplicateError
                      ? 'border-destructive focus-visible:ring-destructive'
                      : undefined
                  }
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setName(nextName);
                    if (!editing && !codeManuallyEdited) {
                      setServiceCode(generateServiceCode(nextName, existingCodeSet));
                    }
                  }}
                />
                {nameDuplicateError && (
                  <p className="text-xs font-medium text-destructive">{nameDuplicateError}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-code">Service Code</Label>
                <Input
                  id="tpl-code"
                  placeholder="LAB-CBC-001"
                  value={serviceCode}
                  className={
                    codeDuplicateError
                      ? 'border-destructive focus-visible:ring-destructive'
                      : undefined
                  }
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setServiceCode(nextCode);
                    if (!editing) {
                      setCodeManuallyEdited(nextCode.trim().length > 0);
                    }
                  }}
                />
                {codeDuplicateError && (
                  <p className="text-xs font-medium text-destructive">{codeDuplicateError}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tpl-price">Default Selling Price (LKR)</Label>
                <Input
                  id="tpl-price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={defaultSellingPrice}
                  onChange={(e) => setDefaultSellingPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 rounded-lg border p-3.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Required Items (Reference for Clinics)</h4>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setDraftItems((prev) => [
                      ...prev,
                      { key: makeKey(), itemName: '', measurementType: 'PCS', defaultQuantity: '1' },
                    ])
                  }
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Add Item
                </Button>
              </div>

              {draftItems.length === 0 ? (
                <p className="py-2 text-center text-xs text-muted-foreground">
                  No required items added.
                </p>
              ) : (
                <div className="space-y-2">
                  {draftItems.map((row) => (
                    <div
                      key={row.key}
                      className="grid grid-cols-12 items-center gap-2 rounded-md bg-muted/30 p-2"
                    >
                      <div className="col-span-12 sm:col-span-6">
                        <Input
                          placeholder="Item name (e.g. EDTA Tube 3ml)"
                          value={row.itemName}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, itemName: e.target.value } : r,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-3">
                        <Select
                          value={row.measurementType}
                          onValueChange={(val) =>
                            setDraftItems((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, measurementType: val } : r,
                              ),
                            )
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {MEASUREMENT_TYPES.map((m) => (
                              <SelectItem key={m} value={m}>
                                {m}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <Input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={row.defaultQuantity}
                          onChange={(e) =>
                            setDraftItems((prev) =>
                              prev.map((r) =>
                                r.key === row.key ? { ...r, defaultQuantity: e.target.value } : r,
                              ),
                            )
                          }
                        />
                      </div>
                      <div className="col-span-2 text-right sm:col-span-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() =>
                            setDraftItems((prev) => prev.filter((r) => r.key !== row.key))
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={submitting || Boolean(codeDuplicateError) || Boolean(nameDuplicateError)}
              >
                {submitting ? 'Saving...' : editing ? 'Save Changes' : 'Create Template'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(confirmDeactivate)}
        onOpenChange={(open) => {
          if (!open && busyId !== confirmDeactivate?.id) {
            setConfirmDeactivate(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Deactivate Lab Template?</DialogTitle>
            <DialogDescription>
              Are you sure you want to deactivate{' '}
              <span className="font-medium text-foreground">{confirmDeactivate?.name}</span> (
              <span className="font-mono">{confirmDeactivate?.serviceCode}</span>)?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busyId === confirmDeactivate?.id}
              onClick={() => setConfirmDeactivate(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!confirmDeactivate || busyId === confirmDeactivate.id}
              onClick={() => {
                if (confirmDeactivate) {
                  void handleToggleActive(confirmDeactivate);
                }
              }}
            >
              {busyId === confirmDeactivate?.id ? 'Deactivating...' : 'Deactivate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
