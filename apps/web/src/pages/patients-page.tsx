import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Eye,
  LayoutGrid,
  List,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { HelloDocPatternOverlay } from '@/components/hellodoc-pattern-overlay';
import { PatientFormDialog } from '@/components/patient-form-dialog';
import { PatientAvatar } from '@/components/patient-avatar';
import { useClinicAuth } from '@/lib/auth';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  displayPatientAge,
  formatRegisteredDate,
} from '@/features/patients/utils/patient-display';
import {
  GLASS_ICON_CIRCLE,
  LIQUID_GLASS_CARD,
  LIQUID_GLASS_SUBCARD,
} from '@/features/dashboard/glass';
import { cn } from '@/lib/utils';
import { api, ApiError } from '@/lib/api';
import type { Patient } from '@/lib/clinic-types';

function formatSexLabel(sex: Patient['sex']): string | null {
  if (!sex || sex === 'UNKNOWN') return null;
  return sex.charAt(0).toUpperCase() + sex.slice(1).toLowerCase();
}

/** Doctors see patients through their worklist only, not the clinic-wide directory. */
export function PatientsPage() {
  const { user } = useClinicAuth();
  if (user?.role === 'clinic_doctor') return <Navigate to="/doctor/worklist" replace />;
  return <PatientsDirectory />;
}

function PatientsDirectory() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [phone, setPhone] = useState('');
  const [status, setStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [registeredDate, setRegisteredDate] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [limit, setLimit] = useState(10);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [counts, setCounts] = useState<{
    all: number;
    active: number;
    inactive: number;
    thisMonth: number;
  } | null>(null);
  const [applied, setApplied] = useState<{
    q: string;
    phone: string;
    status: 'ALL' | 'ACTIVE' | 'INACTIVE';
    from: string;
    to: string;
  }>({ q: '', phone: '', status: 'ACTIVE', from: '', to: '' });

  // Dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingPatientId, setEditingPatientId] = useState<string | null>(null);

  const createParam = searchParams.get('create') === '1';
  const editParam = searchParams.get('edit');

  useEffect(() => {
    if (createParam) {
      setEditingPatientId(null);
      setFormOpen(true);
    } else if (editParam) {
      setEditingPatientId(editParam);
      setFormOpen(true);
    }
  }, [createParam, editParam]);

  const openCreate = useCallback(() => {
    setEditingPatientId(null);
    setFormOpen(true);
    const next = new URLSearchParams(searchParams);
    next.set('create', '1');
    next.delete('edit');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const openEdit = useCallback(
    (id: string) => {
      setEditingPatientId(id);
      setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.set('edit', id);
      next.delete('create');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const closeForm = useCallback(
    (open: boolean) => {
      setFormOpen(open);
      if (!open) {
        setEditingPatientId(null);
        const next = new URLSearchParams(searchParams);
        next.delete('create');
        next.delete('edit');
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPhoneError(null);
    try {
      const usePhoneSearch = Boolean(applied.phone.trim());
      const data = usePhoneSearch
        ? await api<{ items: Patient[]; total: number }>('/clinic/patients/search', {
            method: 'POST',
            json: {
              phone: applied.phone.trim() || undefined,
              q: applied.q.trim() || undefined,
              status: applied.status,
              limit,
              offset,
            },
          })
        : await api<{ items: Patient[]; total: number }>(
            `/clinic/patients?${new URLSearchParams({
              status: applied.status,
              limit: String(limit),
              offset: String(offset),
              ...(applied.q.trim() ? { q: applied.q.trim() } : {}),
              ...(applied.from ? { from: applied.from } : {}),
              ...(applied.to ? { to: applied.to } : {}),
              sortBy: 'createdAt',
              sortDir: 'desc',
            })}`,
          );
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      if (applied.phone.trim() && err instanceof ApiError && err.status === 400) {
        setPhoneError(err.message);
      } else {
        setError(err instanceof ApiError ? err.message : 'Failed to load patients');
      }
    } finally {
      setLoading(false);
    }
  }, [applied, limit, offset]);

  const loadCounts = useCallback(async () => {
    try {
      const now = new Date();
      const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
      const monthEndDate = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      const monthEnd = `${monthEndDate.getFullYear()}-${String(monthEndDate.getMonth() + 1).padStart(2, '0')}-${String(monthEndDate.getDate()).padStart(2, '0')}`;
      const [allRes, activeRes, inactiveRes, thisMonthRes] = await Promise.all([
        api<{ total: number }>('/clinic/patients?status=ALL&limit=1', { toast: false }),
        api<{ total: number }>('/clinic/patients?status=ACTIVE&limit=1', { toast: false }),
        api<{ total: number }>('/clinic/patients?status=INACTIVE&limit=1', { toast: false }),
        api<{ total: number }>(
          `/clinic/patients?status=ALL&from=${monthStart}&to=${monthEnd}&limit=1`,
          { toast: false },
        ),
      ]);
      setCounts({
        all: allRes.total,
        active: activeRes.total,
        inactive: inactiveRes.total,
        thisMonth: thisMonthRes.total,
      });
    } catch {
      // Non-critical summary counts
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadCounts();
  }, [loadCounts]);

  useEffect(() => {
    setOffset(0);
    setApplied((prev) =>
      prev.status === status && prev.from === registeredDate && prev.to === registeredDate
        ? prev
        : { ...prev, status, from: registeredDate, to: registeredDate },
    );
  }, [status, registeredDate]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setOffset(0);
      setApplied((prev) =>
        prev.q === q && prev.phone === phone ? prev : { ...prev, q, phone },
      );
    }, 250);
    return () => window.clearTimeout(handle);
  }, [q, phone]);

  const monthLabel = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  const kpiCards = [
    {
      icon: Users,
      hero: true,
      filterStatus: 'ALL' as const,
      iconClass: 'border border-white/25 bg-white/15 text-white backdrop-blur-md',
      label: 'Total Patients',
      value: counts?.all,
      hint: 'All registered records',
    },
    {
      icon: CheckCircle2,
      hero: false,
      filterStatus: 'ACTIVE' as const,
      iconClass: 'text-emerald-600 dark:text-emerald-400',
      label: 'Active Patients',
      value: counts?.active,
      hint: 'Available for booking',
    },
    {
      icon: UserX,
      hero: false,
      filterStatus: 'INACTIVE' as const,
      iconClass: 'text-amber-600 dark:text-amber-400',
      label: 'Inactive Patients',
      value: counts?.inactive,
      hint: 'Deactivated profiles',
    },
    {
      icon: CalendarDays,
      hero: false,
      filterStatus: null,
      iconClass: 'text-sky-600 dark:text-sky-400',
      label: 'Registered This Month',
      value: counts?.thisMonth,
      hint: `New in ${monthLabel}`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            Patients
          </h1>
          <p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">
            Register, search and manage your clinic&apos;s patient records.
          </p>
        </div>
        <Button
          type="button"
          onClick={openCreate}
          className="h-9 cursor-pointer gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8]"
        >
          <Plus className="size-4" />
          Register Patient
        </Button>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isClickable = card.filterStatus !== null;
          const isActive = isClickable && status === card.filterStatus;
          return (
            <Card
              key={card.label}
              role={isClickable ? 'button' : undefined}
              tabIndex={isClickable ? 0 : undefined}
              aria-pressed={isClickable ? isActive : undefined}
              title={isClickable ? 'Click to filter' : undefined}
              onClick={
                isClickable
                  ? () => {
                      setStatus(card.filterStatus);
                      setOffset(0);
                    }
                  : undefined
              }
              onKeyDown={
                isClickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setStatus(card.filterStatus);
                        setOffset(0);
                      }
                    }
                  : undefined
              }
              className={cn(
                card.hero
                  ? 'rounded-3xl border border-white/30 bg-gradient-to-br from-[#2563EB] via-[#2563EB] to-[#0EA5E9] text-white shadow-[0_14px_34px_rgba(37,99,235,0.25)] ring-1 ring-white/20 backdrop-blur-xl transition-all duration-200'
                  : LIQUID_GLASS_CARD,
                isClickable && 'cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring',
                isActive && !card.hero && 'border-[#2563EB]/45 ring-2 ring-[#2563EB]/25',
                isActive && card.hero && 'ring-2 ring-white/50',
              )}
            >
              <CardContent className="flex items-center gap-3.5 p-4 sm:p-5">
                <div
                  className={cn(
                    card.hero
                      ? 'flex size-10 shrink-0 items-center justify-center rounded-full'
                      : cn(GLASS_ICON_CIRCLE, 'size-10'),
                    card.iconClass,
                  )}
                >
                  <Icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <p
                    className={cn(
                      'truncate text-[11px] font-semibold uppercase tracking-wider sm:text-xs',
                      card.hero ? 'text-white/85' : 'text-muted-foreground',
                    )}
                  >
                    {card.label}
                  </p>
                  {typeof card.value === 'number' ? (
                    <p
                      className={cn(
                        'mt-0.5 text-2xl font-bold tracking-tight tabular-nums',
                        card.hero ? 'text-white' : 'text-foreground',
                      )}
                    >
                      {card.value.toLocaleString()}
                    </p>
                  ) : (
                    <Skeleton className={cn('mt-1 h-7 w-14', card.hero && 'bg-white/25')} />
                  )}
                  <p
                    className={cn(
                      'mt-0.5 truncate text-[11px]',
                      card.hero ? 'text-white/80' : 'text-muted-foreground',
                    )}
                  >
                    {card.hint}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card className={cn(LIQUID_GLASS_CARD, 'overflow-hidden')}>
        <CardHeader className="gap-4 border-b border-white/60 pb-4 dark:border-white/10">
          <div className="flex items-center gap-3">
            <div className={GLASS_ICON_CIRCLE}>
              <Users className="size-4 text-[#2563EB] dark:text-sky-400" />
            </div>
            <div>
              <CardTitle className="text-base font-semibold">Patient directory</CardTitle>
              <CardDescription className="text-xs">
                Search by name, patient ID, phone number or status.
              </CardDescription>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-1 flex-wrap items-start gap-2.5">
              <div className="relative min-w-[14rem] flex-1 sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search by name or patient ID..."
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  className="h-9 rounded-full border-white/80 bg-white/70 pl-9 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
                />
              </div>
              <div className="min-w-[12rem] sm:max-w-[13rem]">
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="tel"
                    inputMode="tel"
                    placeholder="Phone (e.g. 0771234567)"
                    value={phone}
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/[^\d+\-\s()]/g, '');
                      setPhone(digitsOnly);
                      if (phoneError) setPhoneError(null);
                    }}
                    className={cn(
                      'h-9 rounded-full border-white/80 bg-white/70 pl-9 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55',
                      phoneError && 'border-destructive focus-visible:ring-destructive',
                    )}
                  />
                </div>
                {phoneError ? (
                  <p className="mt-1 text-[11px] text-destructive">{phoneError}</p>
                ) : null}
              </div>
              <Select
                value={status}
                onValueChange={(value) => setStatus(value as typeof status)}
              >
                <SelectTrigger className="h-9 w-36 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-white/80 bg-white/90 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90">
                  <SelectItem value="ACTIVE" className="rounded-xl">Active</SelectItem>
                  <SelectItem value="INACTIVE" className="rounded-xl">Inactive</SelectItem>
                  <SelectItem value="ALL" className="rounded-xl">All Statuses</SelectItem>
                </SelectContent>
              </Select>
              <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className={cn(
                      'h-9 w-full shrink-0 cursor-pointer justify-between gap-2 rounded-full border-white/80 bg-white/70 px-3 font-normal shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55 sm:w-44',
                      !registeredDate && 'text-muted-foreground',
                    )}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2 truncate">
                      <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">
                        {registeredDate
                          ? formatRegisteredDate(`${registeredDate}T12:00:00`)
                          : 'Registered date'}
                      </span>
                    </span>
                    {registeredDate ? (
                      <span
                        role="button"
                        aria-label="Clear registered date"
                        className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRegisteredDate('');
                          setOffset(0);
                        }}
                      >
                        <X className="size-3.5" />
                      </span>
                    ) : (
                      <span className="flex size-5 shrink-0 items-center justify-center">
                        <ChevronDown className="size-3.5 text-muted-foreground" />
                      </span>
                    )}
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-auto rounded-2xl border-white/80 bg-white/90 p-0 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90"
                  align="start"
                >
                  <Calendar
                    mode="single"
                    captionLayout="dropdown"
                    selected={
                      registeredDate ? new Date(`${registeredDate}T12:00:00`) : undefined
                    }
                    onSelect={(date) => {
                      if (!date) {
                        setRegisteredDate('');
                      } else {
                        const y = date.getFullYear();
                        const m = String(date.getMonth() + 1).padStart(2, '0');
                        const d = String(date.getDate()).padStart(2, '0');
                        setRegisteredDate(`${y}-${m}-${d}`);
                      }
                      setOffset(0);
                      setDatePickerOpen(false);
                    }}
                  />
                  <div className="flex items-center justify-between border-t border-border/70 px-3 py-2 text-xs">
                    <button
                      type="button"
                      className="cursor-pointer font-medium text-foreground hover:text-primary"
                      onClick={() => {
                        const now = new Date();
                        const y = now.getFullYear();
                        const m = String(now.getMonth() + 1).padStart(2, '0');
                        const d = String(now.getDate()).padStart(2, '0');
                        setRegisteredDate(`${y}-${m}-${d}`);
                        setOffset(0);
                        setDatePickerOpen(false);
                      }}
                    >
                      Today
                    </button>
                    {registeredDate ? (
                      <button
                        type="button"
                        className="cursor-pointer font-medium text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setRegisteredDate('');
                          setOffset(0);
                          setDatePickerOpen(false);
                        }}
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                </PopoverContent>
              </Popover>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 cursor-pointer gap-1.5 rounded-full border-white/80 bg-white/65 px-3.5 backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
                onClick={() => {
                  setQ('');
                  setPhone('');
                  setPhoneError(null);
                  setStatus('ACTIVE');
                  setRegisteredDate('');
                  setOffset(0);
                  setApplied({ q: '', phone: '', status: 'ACTIVE', from: '', to: '' });
                }}
              >
                <RotateCcw className="size-3.5 text-muted-foreground" />
                Reset
              </Button>
            </div>

            <div
              className="inline-flex w-fit items-center gap-1 rounded-full border border-white/75 bg-white/55 p-1 backdrop-blur-sm dark:border-white/12 dark:bg-white/[0.06]"
              role="group"
              aria-label="View mode"
            >
              <Button
                type="button"
                size="icon"
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                className={cn(
                  'size-7 cursor-pointer rounded-full',
                  viewMode === 'list' && 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
                )}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
              >
                <List className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                className={cn(
                  'size-7 cursor-pointer rounded-full',
                  viewMode === 'grid' && 'bg-[#2563EB] text-white hover:bg-[#1D4ED8]',
                )}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                onClick={() => setViewMode('grid')}
              >
                <LayoutGrid className="size-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {loading && items.length === 0 ? (
            <div className="space-y-3 p-6">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-9 rounded-full" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              ))}
            </div>
          ) : null}
          {error ? (
            <div className="space-y-2 p-6">
              <p className="text-sm text-destructive">{error}</p>
              <Button type="button" variant="secondary" onClick={() => void load()}>
                Retry
              </Button>
            </div>
          ) : null}
          {!loading && !error && items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
              <div className={GLASS_ICON_CIRCLE}>
                <Users className="size-4 text-muted-foreground" />
              </div>
              <p className="text-sm font-medium text-foreground">No patients found</p>
              <p className="text-xs text-muted-foreground">
                {q || phone || registeredDate || status !== 'ACTIVE'
                  ? 'Try adjusting your search or filter criteria.'
                  : 'Register your first patient to get started.'}
              </p>
              <div className="mt-1 flex items-center gap-2">
                {q || phone || registeredDate || status !== 'ACTIVE' ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 cursor-pointer gap-1.5 rounded-full border-white/80 bg-white/70 px-3.5 text-xs backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
                    onClick={() => {
                      setQ('');
                      setPhone('');
                      setPhoneError(null);
                      setStatus('ACTIVE');
                      setRegisteredDate('');
                      setOffset(0);
                      setApplied({ q: '', phone: '', status: 'ACTIVE', from: '', to: '' });
                    }}
                  >
                    <RotateCcw className="size-3.5" />
                    Reset filters
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 cursor-pointer rounded-full bg-[#2563EB] px-3.5 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                    onClick={openCreate}
                  >
                    Register first patient
                  </Button>
                )}
              </div>
            </div>
          ) : null}
          {items.length > 0 ? (
            <div
              className={cn(
                'transition-opacity duration-150',
                loading && 'pointer-events-none opacity-60',
              )}
            >
              {viewMode === 'list' ? (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/50 bg-white/40 hover:bg-white/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.03]">
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Patient ID
                      </TableHead>
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Patient Name
                      </TableHead>
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Age
                      </TableHead>
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Primary Contact
                      </TableHead>
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Status
                      </TableHead>
                      <TableHead className="h-10 py-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Registered
                      </TableHead>
                      <TableHead className="h-10 py-2 text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((patient) => {
                      const sexLabel = formatSexLabel(patient.sex);
                      const displayName = patient.preferredName || patient.fullName;

                      return (
                        <TableRow
                          key={patient.id}
                          className="border-white/50 transition-colors hover:bg-white/55 dark:border-white/10 dark:hover:bg-white/[0.05]"
                        >
                          <TableCell className="py-2.5 font-mono text-xs tracking-wide text-muted-foreground">
                            {patient.patientNumber}
                          </TableCell>
                          <TableCell className="py-2.5 font-medium text-foreground">
                            <div className="flex items-center gap-3">
                              <PatientAvatar
                                patientId={patient.id}
                                displayName={displayName}
                                status={patient.status}
                                size="default"
                                className="shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="truncate">{displayName}</div>
                                {sexLabel ? (
                                  <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                                    {sexLabel}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="py-2.5 text-sm text-foreground">
                            {displayPatientAge(patient, { includeDob: false })}
                          </TableCell>
                          <TableCell className="py-2.5 text-sm text-foreground">
                            {patient.primaryContact?.displayValue ? (
                              <span className="inline-flex items-center gap-1.5">
                                <Phone className="size-3.5 text-muted-foreground" />
                                {patient.primaryContact.displayValue}
                              </span>
                            ) : (
                              '—'
                            )}
                          </TableCell>
                          <TableCell className="py-2.5">
                            <Badge
                              tone={patient.status === 'ACTIVE' ? 'active' : 'suspended'}
                              className="gap-1.5 rounded-full px-2.5 py-0.5 font-medium"
                            >
                              <span
                                className={
                                  patient.status === 'ACTIVE'
                                    ? 'size-1.5 rounded-full bg-emerald-500'
                                    : 'size-1.5 rounded-full bg-rose-500'
                                }
                              />
                              {patient.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                            </Badge>
                          </TableCell>
                          <TableCell className="py-2.5 text-sm text-muted-foreground">
                            {formatRegisteredDate(patient.createdAt)}
                          </TableCell>
                          <TableCell className="py-2.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <TableActionButton asChild label={`View ${displayName}`} className="rounded-full">
                                <Link to={`/patients/${patient.id}`}>
                                  <Eye className="size-3.5" />
                                </Link>
                              </TableActionButton>
                              <TableActionButton
                                label={`Edit ${displayName}`}
                                className="rounded-full"
                                onClick={() => openEdit(patient.id)}
                              >
                                <Pencil className="size-3.5" />
                              </TableActionButton>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((patient) => {
                    const sexLabel = formatSexLabel(patient.sex);
                    const displayName = patient.preferredName || patient.fullName;
                    return (
                      <div
                        key={patient.id}
                        className={cn(LIQUID_GLASS_SUBCARD, 'relative flex flex-col justify-between gap-3 overflow-hidden p-4')}
                      >
                        <HelloDocPatternOverlay className="opacity-40" />
                        <div className="relative z-10 flex items-start justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-3">
                            <PatientAvatar
                              patientId={patient.id}
                              displayName={displayName}
                              status={patient.status}
                              size="default"
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-xs text-muted-foreground">
                                {patient.patientNumber}
                              </p>
                              <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                                {displayName}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {[displayPatientAge(patient, { includeDob: false }), sexLabel]
                                  .filter((v) => v && v !== '—')
                                  .join(' · ') || '—'}
                              </p>
                            </div>
                          </div>
                          <Badge
                            tone={patient.status === 'ACTIVE' ? 'active' : 'suspended'}
                            className="shrink-0 gap-1.5 rounded-full px-2.5 py-0.5 font-medium"
                          >
                            <span
                              className={
                                patient.status === 'ACTIVE'
                                  ? 'size-1.5 rounded-full bg-emerald-500'
                                  : 'size-1.5 rounded-full bg-rose-500'
                              }
                            />
                            {patient.status === 'ACTIVE' ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>

                        <div className="relative z-10 flex items-center justify-between border-t border-white/50 pt-2.5 text-xs text-muted-foreground dark:border-white/10">
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="size-3.5" />
                            {patient.primaryContact?.displayValue ?? '—'}
                          </span>
                          <div className="flex items-center gap-1">
                            <TableActionButton asChild label={`View ${displayName}`} className="rounded-full">
                              <Link to={`/patients/${patient.id}`}>
                                <Eye className="size-3.5" />
                              </Link>
                            </TableActionButton>
                            <TableActionButton
                              label={`Edit ${displayName}`}
                              className="rounded-full"
                              onClick={() => openEdit(patient.id)}
                            >
                              <Pencil className="size-3.5" />
                            </TableActionButton>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="border-t border-white/50 bg-white/30 px-4 py-3 dark:border-white/10 dark:bg-white/[0.02]">
                <TablePagination
                  variant="compact"
                  total={total}
                  limit={limit}
                  offset={offset}
                  pageSizeOptions={[10, 20, 30, 50]}
                  onPageChange={setOffset}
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

      <PatientFormDialog
        open={formOpen}
        onOpenChange={closeForm}
        patientId={editingPatientId}
        onSaved={() => {
          void load();
          void loadCounts();
        }}
      />
    </div>
  );
}
