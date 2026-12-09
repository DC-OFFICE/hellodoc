import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { ConsultationSession, Doctor } from '@/lib/clinic-types';
import {
  CreateSessionDialog,
  type CreateSessionDefaults,
} from '../components/CreateSessionDialog';
import { SessionDetailDialog } from '../components/SessionDetailDialog';
import { OpenSessionsPanel } from '../components/OpenSessionsPanel';
import { SessionEmptyState } from '../components/SessionEmptyState';
import { SessionsCalendarView } from '../components/SessionsCalendarView';
import { SessionsMonthView } from '../components/SessionsMonthView';
import { SessionsDataTable, type SessionRow } from '../components/SessionsDataTable';
import { SessionsPageHeader } from '../components/SessionsPageHeader';
import {
  SessionsSummaryCards,
  type SessionsSummary,
} from '../components/SessionsSummaryCards';
import { SessionsToolbar } from '../components/SessionsToolbar';
import { useSessionFilters } from '../hooks/useSessionFilters';
import {
  addDaysIso,
  clinicTodayIso,
  monthGridDates,
  startOfWeekIso,
} from '../utils/session-formatters';

const CALENDAR_PAGE_LIMIT = 200;
const CALENDAR_MAX_PAGES = 10;

export function SessionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { filters, patch, reset } = useSessionFilters();
  const [items, setItems] = useState<ConsultationSession[]>([]);
  const [summarySource, setSummarySource] = useState<ConsultationSession[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Calendar view: month by default, any date inside the visible month or week.
  const [calendarMode, setCalendarMode] = useState<'month' | 'week'>('month');
  const [calendarDate, setCalendarDate] = useState(() => filters.from || clinicTodayIso());
  const [calendarItems, setCalendarItems] = useState<ConsultationSession[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [hasEverLoaded, setHasEverLoaded] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createDefaults, setCreateDefaults] = useState<CreateSessionDefaults>({});

  // Session Detail / Edit Dialog state
  const detailId = searchParams.get('detail');
  const isEdit = searchParams.get('edit') === '1';
  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [startInEdit, setStartInEdit] = useState(false);

  useEffect(() => {
    if (detailId) {
      setSelectedSessionId(detailId);
      setStartInEdit(isEdit);
      setDetailOpen(true);
    }
  }, [detailId, isEdit]);

  const openSessionDetail = useCallback(
    (sessionId: string, edit = false) => {
      setSelectedSessionId(sessionId);
      setStartInEdit(edit);
      setDetailOpen(true);
      const next = new URLSearchParams(searchParams);
      next.set('detail', sessionId);
      if (edit) next.set('edit', '1');
      else next.delete('edit');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const closeSessionDetail = useCallback(
    (open: boolean) => {
      setDetailOpen(open);
      if (!open) {
        setSelectedSessionId(null);
        setStartInEdit(false);
        const next = new URLSearchParams(searchParams);
        next.delete('detail');
        next.delete('edit');
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams],
  );

  const openCreate = useCallback((defaults: CreateSessionDefaults = {}) => {
    setCreateDefaults(defaults);
    setCreateOpen(true);
  }, []);

  const closeCreate = useCallback(
    (open: boolean) => {
      setCreateOpen(open);
      if (!open) {
        const next = new URLSearchParams(searchParams);
        next.delete('create');
        next.delete('doctorId');
        next.delete('date');
        setSearchParams(next, { replace: true });
        setCreateDefaults({});
      }
    },
    [searchParams, setSearchParams],
  );

  useEffect(() => {
    if (searchParams.get('create') !== '1') return;
    openCreate({
      doctorId: searchParams.get('doctorId') ?? undefined,
      date: searchParams.get('date') ?? undefined,
    });
  }, [searchParams, openCreate]);

  const doctorMap = useMemo(() => {
    const map = new Map<string, Doctor>();
    for (const d of doctors) map.set(d.id, d);
    return map;
  }, [doctors]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = clinicTodayIso();
      const listParams = new URLSearchParams({
        // "Open" includes paused sessions: both are in progress.
        status: filters.status === 'OPEN' ? 'OPEN,PAUSED' : filters.status,
        limit: '200',
        from: filters.from,
        to: filters.to,
      });
      if (filters.doctorId) listParams.set('doctorId', filters.doctorId);

      const summaryParams = new URLSearchParams({
        status: 'ALL',
        limit: '200',
        from: today,
        to: addDaysIso(today, 90),
      });

      const [sessions, doctorList, summarySessions] = await Promise.all([
        api<{ items: ConsultationSession[] }>(`/clinic/sessions?${listParams}`),
        api<{ items: Doctor[] }>('/clinic/doctors?status=ALL&limit=100'),
        api<{ items: ConsultationSession[] }>(`/clinic/sessions?${summaryParams}`),
      ]);
      setItems(sessions.items);
      setReloadKey((key) => key + 1);
      setDoctors(doctorList.items);
      setSummarySource(summarySessions.items);
      setHasEverLoaded(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load sessions');
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.from, filters.to, filters.doctorId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (filters.view === 'calendar') {
      setCalendarDate(filters.from || clinicTodayIso());
    }
  }, [filters.view, filters.from]);

  const weekStart = startOfWeekIso(calendarDate);

  // The visible month or week. A custom From/To range narrows it; the default range does not.
  const calendarRange = useMemo(() => {
    const days = calendarMode === 'month' ? monthGridDates(calendarDate) : null;
    const from = days ? days[0]! : weekStart;
    const to = days ? days[days.length - 1]! : addDaysIso(weekStart, 6);
    const today = clinicTodayIso();
    if (filters.from === today && filters.to === today) return { from, to };
    return {
      from: filters.from > from ? filters.from : from,
      to: filters.to && filters.to < to ? filters.to : to,
    };
  }, [calendarMode, calendarDate, weekStart, filters.from, filters.to]);

  // The calendar loads its own visible range so a busy month is never cut off by the list limit.
  useEffect(() => {
    if (filters.view !== 'calendar' || reloadKey === 0) return;
    if (calendarRange.from > calendarRange.to) {
      setCalendarItems([]);
      return;
    }
    let cancelled = false;
    setCalendarLoading(true);
    (async () => {
      const all: ConsultationSession[] = [];
      for (let page = 0; page < CALENDAR_MAX_PAGES; page += 1) {
        const params = new URLSearchParams({
          status: filters.status === 'OPEN' ? 'OPEN,PAUSED' : filters.status,
          from: calendarRange.from,
          to: calendarRange.to,
          limit: String(CALENDAR_PAGE_LIMIT),
          offset: String(page * CALENDAR_PAGE_LIMIT),
        });
        if (filters.doctorId) params.set('doctorId', filters.doctorId);
        const res = await api<{ items: ConsultationSession[] }>(`/clinic/sessions?${params}`);
        all.push(...res.items);
        if (res.items.length < CALENDAR_PAGE_LIMIT) break;
      }
      if (!cancelled) setCalendarItems(all);
    })()
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load sessions');
      })
      .finally(() => {
        if (!cancelled) setCalendarLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [filters.view, filters.status, filters.doctorId, calendarRange.from, calendarRange.to, reloadKey]);

  const filteredRows: SessionRow[] = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    return items
      .filter((session) => {
        if (!q) return true;
        return (session.doctorDisplayName ?? '').toLowerCase().includes(q);
      })
      .map((session) => ({
        ...session,
        specialization: doctorMap.get(session.doctorId)?.specialization ?? null,
      }));
  }, [items, filters.q, doctorMap]);

  const summary: SessionsSummary | null = useMemo(() => {
    if (!hasEverLoaded) return null;
    const today = clinicTodayIso();
    const now = Date.now();
    let todayCount = 0;
    let upcomingCount = 0;
    let scheduledCapacity = 0;
    let cancelledCount = 0;
    let openCount = 0;
    for (const s of summarySource) {
      // Matches the "Open" status filter: open or paused sessions.
      if (s.status === 'OPEN' || s.status === 'PAUSED') openCount += 1;
      if (s.status === 'CANCELLED') {
        cancelledCount += 1;
        continue;
      }
      if (s.status !== 'SCHEDULED') continue;
      if (s.localDate === today) todayCount += 1;
      if (new Date(s.startAt).getTime() > now) {
        upcomingCount += 1;
        scheduledCapacity += s.capacity;
      }
    }
    return {
      todayCount,
      upcomingCount,
      scheduledCapacity,
      cancelledCount,
      openCount,
      rangeLabel: `Next 90 days from ${today}`,
    };
  }, [summarySource, hasEverLoaded]);

  const calendarSessions = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    if (!q) return calendarItems;
    return calendarItems.filter((s) => (s.doctorDisplayName ?? '').toLowerCase().includes(q));
  }, [calendarItems, filters.q]);

  const handleReset = useCallback(() => {
    setCalendarDate(clinicTodayIso());
    setCalendarMode('month');
    reset();
  }, [reset]);

  const pageIndex = Math.max(0, filters.page - 1);

  return (
    <div className="space-y-5">
      <SessionsPageHeader onCreate={() => openCreate()} />
      <SessionsSummaryCards
        summary={summary}
        loading={loading && !hasEverLoaded}
        openActive={filters.status === 'OPEN'}
        onOpenSessionsClick={() => {
          const today = clinicTodayIso();
          patch({ status: 'OPEN', from: today, to: addDaysIso(today, 90), view: 'list', q: '' });
        }}
      />

      <Card className="shadow-none">
        <CardContent className="space-y-4 pt-5">
          <SessionsToolbar
            filters={filters}
            doctors={doctors.filter((d) => d.status === 'ACTIVE' || d.id === filters.doctorId)}
            onChange={patch}
            onReset={handleReset}
          />

          {error ? (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertTitle>Unable to load sessions</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center gap-3">
                <span>{error}</span>
                <Button type="button" size="sm" variant="secondary" onClick={() => void load()}>
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          ) : null}

          {loading && !hasEverLoaded ? (
            <div className="space-y-3 py-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-2/3" />
            </div>
          ) : null}

          {hasEverLoaded ? (
            <div
              className={cn(
                'transition-opacity duration-150',
                loading && 'pointer-events-none opacity-60',
              )}
            >
              {!error && filters.view === 'list' && filteredRows.length === 0 ? (
                <SessionEmptyState
                  variant={items.length === 0 && !filters.q ? 'empty' : 'filtered'}
                  onReset={handleReset}
                  onCreate={() => openCreate()}
                />
              ) : null}

              {!error && filteredRows.length > 0 && filters.view === 'list' && filters.status === 'OPEN' ? (
                <OpenSessionsPanel
                  sessions={filteredRows}
                  onSelectSession={(id) => openSessionDetail(id, false)}
                />
              ) : null}

              {!error && filteredRows.length > 0 && filters.view === 'list' && filters.status !== 'OPEN' ? (
                <SessionsDataTable
                  data={filteredRows}
                  pageIndex={pageIndex}
                  pageSize={filters.pageSize}
                  onPageChange={(page) => patch({ page }, { resetPage: false })}
                  onPageSizeChange={(pageSize) => patch({ pageSize, page: 1 })}
                  onCreate={() => openCreate()}
                  onSelectSession={(id, edit) => openSessionDetail(id, edit)}
                  onCancel={async (sessionId, reason) => {
                    await api(`/clinic/sessions/${sessionId}/cancel`, {
                      method: 'POST',
                      json: { reason },
                    });
                    await load();
                  }}
                />
              ) : null}

              {!error && filters.view === 'calendar' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div
                      className="inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5"
                      role="group"
                      aria-label="Calendar period"
                    >
                      <Button
                        type="button"
                        size="sm"
                        variant={calendarMode === 'month' ? 'default' : 'ghost'}
                        aria-pressed={calendarMode === 'month'}
                        onClick={() => setCalendarMode('month')}
                      >
                        Month View
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={calendarMode === 'week' ? 'default' : 'ghost'}
                        aria-pressed={calendarMode === 'week'}
                        onClick={() => setCalendarMode('week')}
                      >
                        Week View
                      </Button>
                    </div>
                    {calendarLoading ? <Skeleton className="h-4 w-24" /> : null}
                  </div>
                  {calendarMode === 'month' ? (
                    <SessionsMonthView
                      sessions={calendarSessions}
                      anchorDate={calendarDate}
                      onAnchorChange={setCalendarDate}
                      onCreateDate={(date) => openCreate({ date })}
                      onSelectSession={(id) => openSessionDetail(id, false)}
                      onOpenWeek={(date) => {
                        setCalendarDate(date);
                        setCalendarMode('week');
                      }}
                    />
                  ) : (
                    <SessionsCalendarView
                      sessions={calendarSessions}
                      weekStart={weekStart}
                      onWeekChange={setCalendarDate}
                      onCreateDate={(date) => openCreate({ date })}
                      onSelectSession={(id) => openSessionDetail(id, false)}
                    />
                  )}
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <CreateSessionDialog
        open={createOpen}
        onOpenChange={closeCreate}
        defaults={createDefaults}
        onCreated={() => void load()}
      />

      <SessionDetailDialog
        open={detailOpen}
        onOpenChange={closeSessionDetail}
        sessionId={selectedSessionId}
        initialEdit={startInEdit}
        onUpdated={() => void load()}
      />
    </div>
  );
}
