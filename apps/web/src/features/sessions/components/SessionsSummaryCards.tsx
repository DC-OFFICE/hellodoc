import { CalendarCheck, CalendarDays, Layers, Users, XCircle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { GLASS_ICON_CIRCLE, LIQUID_GLASS_CARD } from '@/features/dashboard/glass';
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
    <Card className={cn(LIQUID_GLASS_CARD, cardClassName)}>
      <CardContent className="flex items-center gap-3.5 px-4 py-4">
        <div className={cn(GLASS_ICON_CIRCLE, 'size-10', iconClassName)}>
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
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
        'cursor-pointer rounded-3xl border border-emerald-500/30 bg-emerald-500/10 shadow-[0_8px_28px_rgba(16,185,129,0.1)] ring-1 ring-emerald-500/15 backdrop-blur-xl transition-all duration-200 hover:border-emerald-500/45 hover:bg-emerald-500/16 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring dark:bg-emerald-500/14',
        active && 'border-emerald-600 ring-2 ring-emerald-500/35',
      )}
    >
      <CardContent className="flex items-center gap-3.5 px-4 py-4">
        <div className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-emerald-500/25 bg-emerald-500/15 text-emerald-700 backdrop-blur-sm dark:text-emerald-400">
          <CalendarCheck className="size-5" />
          {count > 0 ? (
            <span className="absolute -top-0.5 -right-0.5 size-2.5 animate-pulse rounded-full bg-emerald-500" />
          ) : null}
        </div>
        <div className="min-w-0">
          <p className="truncate text-[11px] font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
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
          <Card key={i} className={LIQUID_GLASS_CARD}>
            <CardContent className="flex items-center gap-3.5 px-4 py-4">
              <Skeleton className="size-10 shrink-0 rounded-full" />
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
        iconClassName="text-[#2563EB] dark:text-sky-400"
      />
      <SummaryCard
        icon={Layers}
        label="Upcoming"
        value={summary.upcomingCount}
        hint={summary.rangeLabel}
        iconClassName="text-violet-600 dark:text-violet-400"
      />
      <SummaryCard
        icon={Users}
        label="Scheduled Capacity"
        value={summary.scheduledCapacity}
        hint="Patient slots available"
        iconClassName="text-sky-600 dark:text-sky-400"
      />
      <SummaryCard
        icon={XCircle}
        label="Cancelled"
        value={summary.cancelledCount}
        hint={summary.rangeLabel}
        cardClassName="border-destructive/25 bg-destructive/6 hover:bg-destructive/10 dark:border-destructive/30 dark:bg-destructive/12 dark:hover:bg-destructive/18"
        iconClassName="text-destructive"
      />
    </div>
  );
}
