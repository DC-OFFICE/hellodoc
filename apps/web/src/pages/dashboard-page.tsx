import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  LayoutGrid,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, ApiError } from '@/lib/api';
import { useClinicAuth } from '@/lib/auth';
import type { Doctor, ConsultationSession } from '@/lib/clinic-types';
import { DashboardFilterBar } from '@/features/dashboard/components/DashboardFilterBar';
import { DashboardKpiGrid } from '@/features/dashboard/components/DashboardKpiGrid';
import { DashboardLiveSessions } from '@/features/dashboard/components/DashboardLiveSessions';
import { DashboardRecentActivity } from '@/features/dashboard/components/DashboardRecentActivity';
import { DoctorWorkloadChart } from '@/features/dashboard/components/charts/DoctorWorkloadChart';
import { HourlyArrivalChart } from '@/features/dashboard/components/charts/HourlyArrivalChart';
import { PatientVolumeChart } from '@/features/dashboard/components/charts/PatientVolumeChart';
import { RevenueBreakdownChart } from '@/features/dashboard/components/charts/RevenueBreakdownChart';
import type { DashboardFilters, DashboardMetricsResponse } from '@/features/dashboard/types';

function getTodayIso(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

const SESSION_PAGE_LIMIT = 200;
const SESSION_MAX_PAGES = 10;

/** Deduplicate sessions by id and by (doctorId, localDate, startAt, endAt) slot. */
function deduplicateSessions(items: ConsultationSession[]): ConsultationSession[] {
  const result: ConsultationSession[] = [];
  const seenIds = new Set<string>();
  const seenSlots = new Set<string>();

  for (const session of items) {
    if (seenIds.has(session.id)) continue;
    seenIds.add(session.id);

    const slotKey = `${session.doctorId}|${session.localDate}|${session.startAt ?? ''}|${session.endAt ?? ''}`;
    if (seenSlots.has(slotKey)) continue;
    seenSlots.add(slotKey);

    result.push(session);
  }

  return result;
}

/** Sessions for the session filter: active/scheduled sessions within the date range (and doctor, if selected). */
async function fetchFilterSessions(
  doctorId: string,
  from: string,
  to: string,
): Promise<ConsultationSession[]> {
  const [rangeFrom, rangeTo] = from && to && from > to ? [to, from] : [from, to];
  const all: ConsultationSession[] = [];

  for (let page = 0; page < SESSION_MAX_PAGES; page += 1) {
    const params = new URLSearchParams({
      status: 'SCHEDULED,OPEN,PAUSED,DELAYED,CLOSED',
      limit: String(SESSION_PAGE_LIMIT),
      offset: String(page * SESSION_PAGE_LIMIT),
    });
    if (doctorId !== 'all') {
      params.set('doctorId', doctorId);
    }
    if (rangeFrom) {
      params.set('from', rangeFrom);
    }
    if (rangeTo) {
      params.set('to', rangeTo);
    }

    const res = await api<{ items: ConsultationSession[] }>(`/clinic/sessions?${params}`, { toast: false });
    const items = res?.items ?? [];
    all.push(...items);
    if (items.length < SESSION_PAGE_LIMIT) break;
  }

  return deduplicateSessions(all);
}

export function DashboardPage() {
  const { user } = useClinicAuth();
  const [clinicName, setClinicName] = useState<string | null>(user?.clinicName ?? null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [sessions, setSessions] = useState<ConsultationSession[]>([]);

  const [filters, setFilters] = useState<DashboardFilters>(() => {
    const today = getTodayIso();
    return {
      from: today,
      to: today,
      doctorId: 'all',
      sessionId: 'all',
    };
  });

  const [metrics, setMetrics] = useState<DashboardMetricsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<{ message: string; code?: string } | null>(null);
  const [mobileSection, setMobileSection] = useState<'overview' | 'analytics' | 'sessions' | 'shortcuts'>('overview');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Load clinic metadata, and doctors for filter dropdowns
  useEffect(() => {
    let cancelled = false;

    api<{ clinicName: string }>('/clinic/me', { toast: false })
      .then((me) => {
        if (!cancelled && me?.clinicName) setClinicName(me.clinicName);
      })
      .catch(() => {});

    api<{ items: Doctor[] }>('/clinic/doctors', { toast: false })
      .then((res) => {
        if (!cancelled && res?.items) {
          setDoctors(res.items.filter((d) => d.status === 'ACTIVE'));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  // Load the session filter options for the active date range (and chosen doctor, if selected)
  useEffect(() => {
    let cancelled = false;
    setSessions([]);

    fetchFilterSessions(filters.doctorId, filters.from, filters.to)
      .then((items) => {
        if (!cancelled) setSessions(items);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [filters.doctorId, filters.from, filters.to]);

  // Fetch Dashboard Metrics
  const loadMetrics = useCallback(
    async (isManualRefresh = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);

      setLoadError(null);

      const params = new URLSearchParams({
        from: filters.from,
        to: filters.to,
      });

      if (filters.doctorId !== 'all') {
        params.set('doctorId', filters.doctorId);
      }
      if (filters.sessionId !== 'all') {
        params.set('sessionId', filters.sessionId);
      }

      try {
        const data = await api<DashboardMetricsResponse>(`/clinic/dashboard/metrics?${params}`);
        setMetrics(data);
      } catch (err) {
        setLoadError({
          message: err instanceof Error ? err.message : 'Failed to load dashboard metrics',
          code: err instanceof ApiError ? err.code : undefined,
        });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  const handleFilterChange = (patch: Partial<DashboardFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    const today = getTodayIso();
    setFilters({
      from: today,
      to: today,
      doctorId: 'all',
      sessionId: 'all',
    });
  };

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Top Welcome & Actions Header */}
      <div className="flex flex-col gap-3 md:gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
              {clinicName || "Clinic Workspace"}
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/10 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-teal-700 dark:text-teal-300">
              <Sparkles className="size-3" />
              Live Clinic Operations
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
            Real-time patient throughput, consultation queues, and revenue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 sm:h-9 cursor-pointer text-xs sm:text-sm"
            onClick={() => void loadMetrics(true)}
            disabled={loading || refreshing}
          >
            <RefreshCw className={`mr-1.5 size-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 cursor-pointer text-xs md:hidden"
            onClick={() => setMobileFiltersOpen((v) => !v)}
          >
            <SlidersHorizontal className="mr-1.5 size-3.5" />
            Filters
          </Button>

          <Button asChild variant="outline" size="sm" className="h-8 sm:h-9 cursor-pointer text-xs sm:text-sm">
            <Link to="/appointments">
              <UserPlus className="mr-1.5 size-3.5" />
              Book Appointment
            </Link>
          </Button>

          <Button asChild size="sm" className="h-8 sm:h-9 cursor-pointer text-xs sm:text-sm text-white! hover:text-white!">
            <Link to="/sessions">
              <Plus className="mr-1.5 size-3.5" />
              New Session
            </Link>
          </Button>
        </div>
      </div>

      {/* Filter Toolbar (always visible on md+, toggleable on mobile) */}
      <div className={mobileFiltersOpen ? 'block' : 'hidden md:block'}>
        <DashboardFilterBar
          filters={filters}
          onChange={handleFilterChange}
          onReset={handleResetFilters}
          doctors={doctors}
          sessions={sessions}
          loading={loading || refreshing}
        />
      </div>

      {/* Mobile Section Navigation */}
      <div className="md:hidden">
        <Tabs
          value={mobileSection}
          onValueChange={(v) => setMobileSection(v as typeof mobileSection)}
        >
          <TabsList className="grid w-full grid-cols-4 h-10">
            <TabsTrigger value="overview" className="gap-1 text-xs px-1.5">
              <TrendingUp className="size-3.5 shrink-0" />
              <span>Summary</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-1 text-xs px-1.5">
              <BarChart3 className="size-3.5 shrink-0" />
              <span>Charts</span>
            </TabsTrigger>
            <TabsTrigger value="sessions" className="gap-1 text-xs px-1.5">
              <CalendarClock className="size-3.5 shrink-0" />
              <span>Sessions</span>
            </TabsTrigger>
            <TabsTrigger value="shortcuts" className="gap-1 text-xs px-1.5">
              <LayoutGrid className="size-3.5 shrink-0" />
              <span>Quick</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Error state */}
      {loadError ? (
        <Card className="border-destructive/30 bg-destructive/10">
          <CardContent className="flex items-center justify-between p-4 text-sm text-destructive">
            <span>{loadError.message}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadMetrics()}
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* KPI Cards Grid */}
      <div className={mobileSection === 'overview' ? 'block' : 'hidden md:block'}>
        {metrics ? (
          <DashboardKpiGrid kpis={metrics.kpis} loading={loading} />
        ) : loading ? (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Card key={i} className={`h-28 sm:h-32 animate-pulse bg-muted/30 ${i === 1 ? 'col-span-2 sm:col-span-1' : ''}`} />
            ))}
          </div>
        ) : null}
      </div>

      {/* Analytical Charts Grid */}
      {metrics ? (
        <div className={mobileSection === 'analytics' ? 'space-y-4 md:space-y-6' : 'hidden md:block md:space-y-6'}>
          <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-3">
            <div className="flex flex-col xl:col-span-2">
              <PatientVolumeChart data={metrics.volumeTrends} />
            </div>
            <div className="flex flex-col">
              <RevenueBreakdownChart
                cash={metrics.kpis.cashCollected}
                card={metrics.kpis.cardCollected}
                bank={metrics.kpis.bankCollected}
                total={metrics.kpis.totalCollected}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-2">
            <div className="flex flex-col">
              <DoctorWorkloadChart doctors={metrics.doctorWorkload} />
            </div>
            <div className="flex flex-col">
              <HourlyArrivalChart data={metrics.hourlyDistribution} />
            </div>
          </div>
        </div>
      ) : null}

      {/* Active Operational Sessions */}
      {metrics ? (
        <div className={mobileSection === 'sessions' ? 'block' : 'hidden md:block'}>
          <DashboardLiveSessions sessions={metrics.recentSessions} />
        </div>
      ) : null}

      {/* Module Shortcuts Hub */}
      <div className={mobileSection === 'shortcuts' ? 'block' : 'hidden md:block'}>
        <DashboardRecentActivity />
      </div>
    </div>
  );
}
