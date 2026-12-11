import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, CalendarDays, Clock, Eye, LayoutGrid, List, Users } from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { SessionsCalendarView } from '@/features/sessions/components/SessionsCalendarView';
import {
  addDaysIso,
  clinicTodayIso,
  formatSessionDate,
  formatSessionTime,
  startOfWeekIso,
} from '@/features/sessions/utils/session-formatters';
import { api, ApiError } from '@/lib/api';
import type { ConsultationSession } from '@/lib/clinic-types';

const PAGE_LIMIT = 200;
const MAX_PAGES = 10;

/**
 * Upcoming sessions for one doctor: the current week by default, "View all" for the full list,
 * and a week calendar view that can be moved between weeks.
 */
export function DoctorUpcomingSessionsCard({
  doctorId,
  refreshKey,
}: {
  doctorId: string;
  /** Change this to reload (e.g. after a schedule change). */
  refreshKey?: number;
}) {
  const navigate = useNavigate();
  const today = clinicTodayIso();
  const thisWeekStart = startOfWeekIso(today);
  const [sessions, setSessions] = useState<ConsultationSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [allDialogOpen, setAllDialogOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(5);
  const [weekStart, setWeekStart] = useState(thisWeekStart);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      const all: ConsultationSession[] = [];
      for (let page = 0; page < MAX_PAGES; page += 1) {
        const params = new URLSearchParams({
          doctorId,
          status: 'SCHEDULED',
          from: clinicTodayIso(),
          limit: String(PAGE_LIMIT),
          offset: String(page * PAGE_LIMIT),
        });
        const res = await api<{ items: ConsultationSession[] }>(`/clinic/sessions?${params}`);
        all.push(...res.items);
        if (res.items.length < PAGE_LIMIT) break;
      }
      return all;
    })()
      .then((all) => {
        if (cancelled) return;
        const now = Date.now();
        setSessions(all.filter((s) => new Date(s.startAt).getTime() > now));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load upcoming sessions');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, refreshKey]);

  const thisWeekEnd = addDaysIso(thisWeekStart, 6);
  const thisWeekSessions = useMemo(
    () => sessions.filter((s) => s.localDate <= thisWeekEnd),
    [sessions, thisWeekEnd],
  );
  const calendarSessions = useMemo(() => {
    const end = addDaysIso(weekStart, 6);
    return sessions.filter((s) => s.localDate >= weekStart && s.localDate <= end);
  }, [sessions, weekStart]);

  const paginatedSessions = useMemo(
    () => sessions.slice(offset, offset + limit),
    [sessions, offset, limit],
  );

  return (
    <Card className="flex h-full flex-col shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="size-4 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Upcoming sessions</h2>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {view === 'calendar'
              ? 'Week view · Asia/Colombo'
              : `This week (${thisWeekStart} → ${thisWeekEnd})`}
          </p>
        </div>
        <div className="flex items-center rounded-md border border-border bg-muted/40 p-0.5">
          <Button
            type="button"
            size="sm"
            variant={view === 'list' ? 'default' : 'ghost'}
            onClick={() => setView('list')}
          >
            <List className="size-4" />
            List
          </Button>
          <Button
            type="button"
            size="sm"
            variant={view === 'calendar' ? 'default' : 'ghost'}
            onClick={() => {
              setWeekStart(thisWeekStart);
              setView('calendar');
            }}
          >
            <LayoutGrid className="size-4" />
            Calendar
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col px-0 pb-0 pt-0">
        {loading ? (
          <div className="space-y-2 px-6 pb-6">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-2/3" />
          </div>
        ) : error ? (
          <p className="px-6 pb-6 text-sm text-destructive">{error}</p>
        ) : view === 'calendar' ? (
          <div className="px-6 pb-6">
            <SessionsCalendarView
              sessions={calendarSessions}
              weekStart={weekStart}
              onWeekChange={setWeekStart}
              onSelectSession={(id) => navigate(`/sessions/${id}`)}
            />
          </div>
        ) : (
          <>
            {thisWeekSessions.length === 0 ? (
              <p className="px-6 py-8 text-sm text-muted-foreground">
                {sessions.length === 0
                  ? 'No upcoming sessions.'
                  : 'No more sessions this week.'}
              </p>
            ) : (
              <div className="overflow-x-auto border-t border-border/70">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Date
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Time
                      </TableHead>
                      <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Capacity
                      </TableHead>
                      <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                        Actions
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {thisWeekSessions.map((session) => (
                      <TableRow key={session.id}>
                        <TableCell className="pl-6 font-medium text-foreground">
                          <span className="inline-flex items-center gap-2 whitespace-nowrap">
                            <Calendar className="size-3.5 text-muted-foreground" />
                            {formatSessionDate(session.localDate)}
                          </span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          <span className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums">
                            <Clock className="size-3.5 text-muted-foreground" />
                            {formatSessionTime(session.startAt, session.endAt, session.timezone)}
                          </span>
                        </TableCell>
                        <TableCell className="text-foreground">
                          <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Users className="size-3.5 text-muted-foreground" />
                            {session.capacity}
                          </span>
                        </TableCell>
                        <TableCell className="pr-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <TableActionButton asChild label="View session">
                              <Link to={`/sessions/${session.id}`}>
                                <Eye className="size-3.5" />
                              </Link>
                            </TableActionButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {sessions.length > 0 ? (
              <div className="mt-auto flex justify-end border-t border-border/60 px-6 py-2.5">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="cursor-pointer text-xs font-medium text-primary hover:text-primary"
                  onClick={() => {
                    setOffset(0);
                    setAllDialogOpen(true);
                  }}
                >
                  {`View all (${sessions.length}) →`}
                </Button>
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      <Dialog open={allDialogOpen} onOpenChange={setAllDialogOpen}>
        <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
          <DialogHeader className="shrink-0 border-b border-border/70 px-6 py-4">
            <DialogTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="size-4 text-primary" />
              All upcoming sessions
            </DialogTitle>
            <DialogDescription>
              {sessions.length} scheduled upcoming {sessions.length === 1 ? 'session' : 'sessions'}
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 flex-1 overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="pl-6 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Date
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Time
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Capacity
                  </TableHead>
                  <TableHead className="pr-6 text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedSessions.map((session) => (
                  <TableRow key={session.id}>
                    <TableCell className="pl-6 font-medium text-foreground">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <Calendar className="size-3.5 text-muted-foreground" />
                        {formatSessionDate(session.localDate)}
                      </span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums">
                        <Clock className="size-3.5 text-muted-foreground" />
                        {formatSessionTime(session.startAt, session.endAt, session.timezone)}
                      </span>
                    </TableCell>
                    <TableCell className="text-foreground">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="size-3.5 text-muted-foreground" />
                        {session.capacity}
                      </span>
                    </TableCell>
                    <TableCell className="pr-6 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <TableActionButton asChild label="View session">
                          <Link to={`/sessions/${session.id}`}>
                            <Eye className="size-3.5" />
                          </Link>
                        </TableActionButton>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="shrink-0 border-t border-border/70 bg-muted/20 px-4 py-3">
            <TablePagination
              total={sessions.length}
              limit={limit}
              offset={offset}
              pageSizeOptions={[5, 10, 20, 50]}
              onPageChange={setOffset}
              onLimitChange={(next) => {
                setLimit(next);
                setOffset(0);
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
