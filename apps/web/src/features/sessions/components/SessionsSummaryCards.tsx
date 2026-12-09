import { CalendarCheck, CalendarDays, Layers, Users, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export type SessionsSummary = {
  todayCount: number;
  upcomingCount: number;
  scheduledCapacity: number;
  cancelledCount: number;
  /** Sessions currently in progress (open or paused). */
  openCount: number;
  rangeLabel: string;
};

function SummaryCard({
  icon: Icon,
  label,
  value,
  hint,
  iconClassName,
  cardClassName,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string | number;
  hint: string;
  iconClassName?: string;
  cardClassName?: string;
}) {
  return (
    <Card className={cn('rounded-xl border border-border/80 shadow-2xs', cardClassName)}>
      <CardContent className="flex items-center gap-3.5 px-4 py-3.5">
        <div
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary',
            iconClassName,
          )}
        >
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-0.5 text-2xl font-bold leading-none tabular-nums text-foreground">
            {value}
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>
        </div>
      </CardContent>
    </Card>
  );
}

/** Highlighted, clickable card for sessions that are open right now. */
function OpenSessionsCard({
  count,
  active,
  onClick,
}: {
  count: number;
  active?: boolean;
  onClick?: () => void;
}) {
  return (
    <Card
      role="button"
      tabIndex={0}
      aria-pressed={active}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      title={active ? 'Showing open sessions' : 'Click to view open sessions'}
      className={cn(
        'cursor-pointer rounded-xl border border-emerald-500/25 bg-emerald-500/8 shadow-2xs transition-all hover:border-emerald-500/45 hover:bg-emerald-500/12 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring dark:bg-emerald-500/10',
        active && 'border-emerald-600 ring-2 ring-emerald-500/35',
      )}
    >
      <CardContent className="flex items-center gap-3.5 px-4 py-3.5">
        <div className="relative flex size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
          <CalendarCheck className="size-5" />
          {count > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 animate-pulse rounded-full bg-emerald-500" />
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-emerald-800 dark:text-emerald-300">
            Open Sessions
          </p>
          <p className="mt-0.5 text-2xl font-bold leading-none tabular-nums text-emerald-700 dark:text-emerald-300">
            {count}
          </p>
          <p className="mt-1 truncate text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
            {active ? 'Showing open sessions' : 'Click to manage queues'}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function SessionsSummaryCards({
  summary,
  loading,
  openActive,
  onOpenSessionsClick,
}: {
  summary: SessionsSummary | null;
  loading?: boolean;
  /** True while the list is filtered to open sessions. */
  openActive?: boolean;
  onOpenSessionsClick?: () => void;
}) {
  if (loading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Card key={i} className="rounded-xl shadow-2xs">
            <CardContent className="flex items-center gap-3.5 px-4 py-3.5">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-12" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <OpenSessionsCard
        count={summary.openCount}
        active={openActive}
        onClick={onOpenSessionsClick}
      />
      <SummaryCard
        icon={CalendarDays}
        label="Today's Sessions"
        value={summary.todayCount}
        hint="Scheduled for today"
        iconClassName="bg-primary/10 text-primary"
      />
      <SummaryCard
        icon={Layers}
        label="Upcoming"
        value={summary.upcomingCount}
        hint={summary.rangeLabel}
        iconClassName="bg-violet-500/12 text-violet-600 dark:text-violet-400"
      />
      <SummaryCard
        icon={Users}
        label="Scheduled Capacity"
        value={summary.scheduledCapacity}
        hint="Patient slots available"
        iconClassName="bg-sky-500/12 text-sky-600 dark:text-sky-400"
      />
      <SummaryCard
        icon={XCircle}
        label="Cancelled"
        value={summary.cancelledCount}
        hint={summary.rangeLabel}
        cardClassName="border-destructive/20 bg-destructive/5 dark:bg-destructive/10"
        iconClassName="bg-destructive/12 text-destructive"
      />
    </div>
  );
}
