import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Eye,
  Filter,
  Pencil,
  Plus,
  Power,
  Search,
  UserRound,
  XCircle,
} from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { DoctorDeactivateDialog } from '@/components/doctor-deactivate-dialog';
import { DoctorFormDialog } from '@/components/doctor-form-dialog';
import { DoctorsSummaryCards } from '@/components/doctors-summary-cards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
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
import { api, ApiError } from '@/lib/api';
import type { Doctor } from '@/lib/clinic-types';
import { cn } from '@/lib/utils';

type DoctorStatusFilter = 'ALL' | 'ACTIVE' | 'INACTIVE';

const AVATAR_TONES = [
  'bg-primary/12 text-primary',
  'bg-violet-500/12 text-violet-700 dark:text-violet-300',
  'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  'bg-sky-500/12 text-sky-700 dark:text-sky-300',
];

function getDoctorInitials(name: string): string {
  const cleaned = name.replace(/^(dr\.?|prof\.?)\s+/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DR';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[1]![0] ?? ''}`.toUpperCase();
}

function getAvatarTone(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length]!;
}

export function DoctorsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<Doctor[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<{ all: number; active: number; inactive: number } | null>(null);
  const [limit, setLimit] = useState(10);
  const [offset, setOffset] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<DoctorStatusFilter>('ACTIVE');
  const [specializationFilter, setSpecializationFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<Doctor | null>(null);
  const [reactivating, setReactivating] = useState<Doctor | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [summaryKey, setSummaryKey] = useState(0);

  const openCreate = useCallback(() => {
    setEditingId(null);
    setFormOpen(true);
  }, []);

  const openEdit = useCallback((id: string) => {
    setEditingId(id);
    setFormOpen(true);
  }, []);

  const closeForm = useCallback(
    (open: boolean) => {
      setFormOpen(open);
      if (!open) {
        setEditingId(null);
        const next = new URLSearchParams(searchParams);
        next.delete('create');
        next.delete('edit');
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    if (searchParams.get('create') === '1') {
      openCreate();
      return;
    }
    const editId = searchParams.get('edit');
    if (editId) openEdit(editId);
  }, [searchParams, openCreate, openEdit]);

  const loadCounts = useCallback(async () => {
    try {
      const [allRes, activeRes, inactiveRes] = await Promise.all([
        api<{ total: number }>('/clinic/doctors?status=ALL&limit=1', { toast: false }),
        api<{ total: number }>('/clinic/doctors?status=ACTIVE&limit=1', { toast: false }),
        api<{ total: number }>('/clinic/doctors?status=INACTIVE&limit=1', { toast: false }),
      ]);
      setCounts({
        all: allRes.total,
        active: activeRes.total,
        inactive: inactiveRes.total,
      });
    } catch {
      // Non-blocking count badges
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        status,
        limit: String(limit),
        offset: String(offset),
      });
      if (q.trim()) params.set('q', q.trim());
      const data = await api<{ items: Doctor[]; total: number }>(`/clinic/doctors?${params}`);
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load doctors');
    } finally {
      setLoading(false);
    }
  }, [status, limit, offset, q]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts, summaryKey]);

  const specializationOptions = useMemo(() => {
    const set = new Set<string>();
    for (const d of items) {
      if (d.specialization?.trim()) set.add(d.specialization.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const visibleItems = useMemo(() => {
    if (specializationFilter === 'ALL') return items;
    return items.filter((d) => d.specialization?.trim() === specializationFilter);
  }, [items, specializationFilter]);

  const statusTabs: { value: DoctorStatusFilter; label: string; count?: number }[] = [
    { value: 'ALL', label: 'All doctors', count: counts?.all },
    { value: 'ACTIVE', label: 'Active', count: counts?.active },
    { value: 'INACTIVE', label: 'Inactive', count: counts?.inactive },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            Doctors
          </h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">
            Manage clinic doctor profiles and availability.
          </p>
        </div>
        <Button type="button" onClick={openCreate} className="cursor-pointer">
          <Plus className="size-4" />
          Add Doctor
        </Button>
      </div>

      {/* 4 Summary KPI Cards */}
      <DoctorsSummaryCards refreshKey={summaryKey} />

      {/* Doctor Directory Card */}
      <Card className="overflow-hidden shadow-none">
        <CardHeader className="gap-4 border-b border-border/70 pb-0">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserRound className="size-4" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Doctor directory</CardTitle>
              <CardDescription className="text-xs">
                Search and manage registered doctors.
              </CardDescription>
            </div>
          </div>

          {/* Status Tabs + Search & Specialization Filter */}
          <div className="flex flex-col gap-3 pb-3 pt-1 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid w-full grid-cols-3 items-center overflow-hidden rounded-lg border border-border bg-background sm:inline-flex sm:w-fit">
              {statusTabs.map((tab) => {
                const active = status === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    onClick={() => {
                      setStatus(tab.value);
                      setSpecializationFilter('ALL');
                      setOffset(0);
                    }}
                    className={cn(
                      'cursor-pointer truncate whitespace-nowrap border-b-2 px-2 py-2 text-center text-xs font-medium transition-colors sm:px-3.5 sm:text-sm',
                      active
                        ? 'border-primary bg-primary/10 font-semibold text-primary'
                        : 'border-transparent text-muted-foreground hover:bg-muted/40 hover:text-foreground',
                    )}
                  >
                    {tab.label}
                    {typeof tab.count === 'number' ? ` (${tab.count})` : ''}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:items-center">
              <div className="relative min-w-0 sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search doctors..."
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setOffset(0);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void load();
                  }}
                  className="h-9 pl-8"
                />
              </div>

              <Select
                value={specializationFilter}
                onValueChange={setSpecializationFilter}
              >
                <SelectTrigger className="h-9 w-full sm:w-44">
                  <div className="flex items-center gap-1.5 truncate">
                    <Filter className="size-3.5 shrink-0 text-muted-foreground" />
                    <SelectValue placeholder="Specialization" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All specializations</SelectItem>
                  {specializationOptions.map((spec) => (
                    <SelectItem key={spec} value={spec}>
                      {spec}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="px-0 pt-0 pb-0">
          {loading && visibleItems.length === 0 ? (
            <p className="px-6 py-10 text-sm text-muted-foreground">Loading…</p>
          ) : null}
          {error ? <p className="px-6 py-4 text-sm text-destructive">{error}</p> : null}
          {notice ? <p className="px-6 py-4 text-sm text-primary">{notice}</p> : null}
          {!loading && !error && visibleItems.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              No doctors found.
            </p>
          ) : null}

          {visibleItems.length > 0 ? (
            <div
              className={cn(
                'transition-opacity duration-150',
                loading && 'pointer-events-none opacity-60',
              )}
            >
              {/* Mobile list view (no horizontal scroll) */}
              <div className="divide-y divide-border/70 border-t border-border/70 md:hidden">
                {visibleItems.map((doctor) => (
                  <div key={doctor.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                          getAvatarTone(doctor.id),
                        )}
                      >
                        {getDoctorInitials(doctor.displayName)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-foreground">
                            {doctor.displayName}
                          </span>
                          <Badge
                            tone={doctor.status === 'ACTIVE' ? 'active' : 'suspended'}
                            className="shrink-0 gap-1 px-1.5 py-0 text-[10px] font-medium"
                          >
                            {doctor.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          <span className="font-mono">{doctor.registrationNumber}</span>
                          {doctor.specialization ? ` · ${doctor.specialization}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <TableActionButton asChild label={`View ${doctor.displayName}`}>
                        <Link to={`/doctors/${doctor.id}`}>
                          <Eye className="size-3.5" />
                        </Link>
                      </TableActionButton>
                      <TableActionButton
                        label={`Edit ${doctor.displayName}`}
                        onClick={() => openEdit(doctor.id)}
                      >
                        <Pencil className="size-3.5" />
                      </TableActionButton>
                      <TableActionButton
                        label={
                          doctor.status === 'ACTIVE'
                            ? `Deactivate ${doctor.displayName}`
                            : `Reactivate ${doctor.displayName}`
                        }
                        tone={doctor.status === 'ACTIVE' ? 'destructive' : 'success'}
                        disabled={busyId === doctor.id}
                        onClick={() => {
                          setError(null);
                          setNotice(null);
                          if (doctor.status === 'ACTIVE') {
                            setDeactivating(doctor);
                            return;
                          }
                          setReactivating(doctor);
                        }}
                      >
                        <Power className="size-3.5" />
                      </TableActionButton>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table view */}
              <div className="hidden md:block">
                <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Doctor
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Registration
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Specialization
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Status
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleItems.map((doctor) => (
                    <TableRow key={doctor.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                              getAvatarTone(doctor.id),
                            )}
                          >
                            {getDoctorInitials(doctor.displayName)}
                          </div>
                          <span className="font-semibold text-foreground">
                            {doctor.displayName}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs tracking-wide text-muted-foreground">
                        {doctor.registrationNumber}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {doctor.specialization ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          tone={doctor.status === 'ACTIVE' ? 'active' : 'suspended'}
                          className="gap-1 font-medium"
                        >
                          {doctor.status === 'ACTIVE' ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <XCircle className="size-3" />
                          )}
                          {doctor.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <TableActionButton asChild label={`View ${doctor.displayName}`}>
                            <Link to={`/doctors/${doctor.id}`}>
                              <Eye className="size-3.5" />
                            </Link>
                          </TableActionButton>
                          <TableActionButton
                            label={`Edit ${doctor.displayName}`}
                            onClick={() => openEdit(doctor.id)}
                          >
                            <Pencil className="size-3.5" />
                          </TableActionButton>
                          <TableActionButton
                            label={
                              doctor.status === 'ACTIVE'
                                ? `Deactivate ${doctor.displayName}`
                                : `Reactivate ${doctor.displayName}`
                            }
                            tone={doctor.status === 'ACTIVE' ? 'destructive' : 'success'}
                            disabled={busyId === doctor.id}
                            onClick={() => {
                              setError(null);
                              setNotice(null);
                              if (doctor.status === 'ACTIVE') {
                                // Deactivation may need future sessions cancelled first.
                                setDeactivating(doctor);
                                return;
                              }
                              setReactivating(doctor);
                            }}
                          >
                            <Power className="size-3.5" />
                          </TableActionButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
              <div className="border-t border-border/70 bg-muted/20 px-4 py-3">
                <TablePagination
                  total={total}
                  limit={limit}
                  offset={offset}
                  pageSizeOptions={[10, 20, 30, 50]}
                  onPageChange={(newOffset) => {
                    setOffset(newOffset);
                  }}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setOffset(0);
                  }}
                  disabled={loading}
                />
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <DoctorDeactivateDialog
        doctor={deactivating}
        onOpenChange={(open) => {
          if (!open) setDeactivating(null);
        }}
        onDeactivated={(message) => {
          setDeactivating(null);
          setNotice(message);
          setSummaryKey((key) => key + 1);
          void load();
        }}
      />

      <ConfirmActionDialog
        open={reactivating !== null}
        onOpenChange={(open) => {
          if (!open) setReactivating(null);
        }}
        title={`Reactivate ${reactivating?.displayName ?? 'doctor'}?`}
        description="This doctor will become active again and available for new consultation sessions."
        confirmLabel="Reactivate"
        busy={Boolean(reactivating && busyId === reactivating.id)}
        onConfirm={async () => {
          if (!reactivating) return;
          setBusyId(reactivating.id);
          try {
            await api(`/clinic/doctors/${reactivating.id}/reactivate`, { method: 'POST', json: {} });
            setNotice(`${reactivating.displayName} reactivated.`);
            setReactivating(null);
            setSummaryKey((key) => key + 1);
            await load();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Status update failed');
          } finally {
            setBusyId(null);
          }
        }}
      />

      <DoctorFormDialog
        open={formOpen}
        onOpenChange={closeForm}
        doctorId={editingId}
        onSaved={() => {
          setSummaryKey((key) => key + 1);
          void load();
        }}
      />
    </div>
  );
}
