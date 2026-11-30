import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ConsultationSession } from '@/lib/clinic-types';
import {
  addMonthsIso,
  clinicTodayIso,
  formatSessionTime,
  monthGridDates,
  startOfMonthIso,
} from '../utils/session-formatters';
import { sessionStatusLabel } from '../utils/session-status';
import { SessionStatusBadge } from './SessionStatusBadge';

/** Sessions listed in a day cell before the rest collapse into a "+N more" link. */
const MAX_PER_DAY = 3;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function chipTone(status: string) {
  if (status === 'CANCELLED') return 'border-destructive/20 bg-destructive/10 text-destructive';
  if (status === 'OPEN') return 'border-emerald-500/20 bg-emerald-500/10';
  if (status === 'SCHEDULED') return 'border-primary/20 bg-primary/10';
  return 'border-border bg-muted';
}

export function SessionsMonthView({
  sessions,
  anchorDate,
  onAnchorChange,
  onCreateDate,
  onSelectSession,
  onOpenWeek,
}: {
  sessions: ConsultationSession[];
  /** Any date inside the month to show. */
  anchorDate: string;
  onAnchorChange: (date: string) => void;
  onCreateDate: (date: string) => void;
  onSelectSession: (sessionId: string) => void;
  /** Opens the week containing this date, used by "+N more". */
  onOpenWeek: (date: string) => void;
}) {
  const today = clinicTodayIso();
  const month = anchorDate.slice(0, 7);
  const days = monthGridDates(anchorDate);
  const byDate = new Map<string, ConsultationSession[]>();
  for (const session of sessions) {
    const list = byDate.get(session.localDate) ?? [];
    list.push(session);
    byDate.set(session.localDate, list);
  }
  const agendaDays = days.filter((date) => date.startsWith(month) && byDate.has(date));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">Month view</p>
          <p className="text-xs text-muted-foreground">
            {new Date(`${startOfMonthIso(anchorDate)}T12:00:00`).toLocaleDateString('en-GB', {
              month: 'long',
              year: 'numeric',
            })}{' '}
            · Asia/Colombo
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAnchorChange(addMonthsIso(anchorDate, -1))}
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onAnchorChange(today)}>
            Today
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onAnchorChange(addMonthsIso(anchorDate, 1))}
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Desktop month grid (wide screens only, so columns are not compressed) */}
      <div className="hidden overflow-hidden rounded-lg border xl:block">
        <div className="grid grid-cols-7 border-b bg-muted/50">
          {WEEKDAYS.map((day) => (
            <p key={day} className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
              {day}
            </p>
          ))}
        </div>
        <div className="-mr-px -mb-px grid grid-cols-7">
          {days.map((date) => {
            const daySessions = byDate.get(date) ?? [];
            const shown = daySessions.slice(0, MAX_PER_DAY);
            const hiddenCount = daySessions.length - shown.length;
            const inMonth = date.startsWith(month);
            const isToday = date === today;
            return (
              <div
                key={date}
                className={cn('min-h-28 min-w-0 border-r border-b p-1.5', !inMonth && 'bg-muted/30')}
              >
                <div className="mb-1 flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      'flex size-6 items-center justify-center rounded-full text-xs font-semibold',
                      isToday
                        ? 'bg-primary text-primary-foreground'
                        : inMonth
                          ? 'text-foreground'
                          : 'text-muted-foreground/60',
                    )}
                  >
                    {Number(date.slice(8))}
                  </span>
                  <button
                    type="button"
                    className="text-[10px] font-medium text-primary hover:underline"
                    onClick={() => onCreateDate(date)}
                    aria-label={`Add session on ${date}`}
                  >
                    + Add
                  </button>
                </div>
                <div className="space-y-1">
                  {shown.map((session) => {
                    const time = formatSessionTime(session.startAt, session.endAt, session.timezone);
                    return (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => onSelectSession(session.id)}
                        title={`${session.doctorDisplayName ?? ''} · ${time} · ${sessionStatusLabel(session.status)}`}
                        className={cn(
                          'block w-full cursor-pointer rounded border px-1.5 py-0.5 text-left text-[11px] hover:opacity-80',
                          chipTone(session.status),
                        )}
                      >
                        <span className="block truncate font-medium">{session.doctorDisplayName}</span>
                        <span className="block truncate opacity-80">{time}</span>
                      </button>
                    );
                  })}
                  {hiddenCount > 0 ? (
                    <button
                      type="button"
                      className="px-1 text-[11px] font-medium text-primary hover:underline"
                      onClick={() => onOpenWeek(date)}
                    >
                      +{hiddenCount} more
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile / tablet agenda: only the days that have sessions */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:hidden">
        {agendaDays.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground md:col-span-2">
            No sessions this month
          </p>
        ) : null}
        {agendaDays.map((date) => (
          <div key={date} className="rounded-lg border bg-card p-3 text-card-foreground">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-semibold">
                {new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'short',
                })}
              </p>
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={() => onCreateDate(date)}
              >
                + Add
              </button>
            </div>
            <div className="space-y-2">
              {(byDate.get(date) ?? []).map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelectSession(session.id)}
                  className="flex w-full cursor-pointer items-start justify-between gap-2 rounded-md border px-3 py-2 text-left hover:bg-muted/50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium break-words">{session.doctorDisplayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatSessionTime(session.startAt, session.endAt, session.timezone)}
                    </p>
                  </div>
                  <SessionStatusBadge status={session.status} />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
