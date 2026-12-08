import { ArrowDownRight, ArrowUpRight, Building2, CheckCircle2, DollarSign, Hourglass, Layers, Stethoscope, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { DashboardKpis } from '../types';

interface DashboardKpiGridProps {
  kpis: DashboardKpis;
  loading?: boolean;
}

export function DashboardKpiGrid({ kpis }: DashboardKpiGridProps) {
  const renderDelta = (delta: number | null) => {
    if (delta === null) return null;
    const isPositive = delta >= 0;
    return (
      <div
        className={cn(
          'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
          isPositive
            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
            : 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
        )}
      >
        {isPositive ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />}
        <span>{Math.abs(delta)}%</span>
        <span className="font-normal opacity-75">vs prev</span>
      </div>
    );
  };

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
      {/* 1. Patient Visits */}
      <Card className="col-span-2 sm:col-span-1 shadow-xs transition-shadow hover:shadow-md">
        <CardContent className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Patient Visits
            </span>
            <div className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Users className="size-3.5 sm:size-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline justify-between gap-2">
            <div className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpis.totalAppointments}
            </div>
            {renderDelta(kpis.deltas.appointmentsPct)}
          </div>

          <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-1.5 pt-2.5 sm:pt-3 border-t border-border/60 text-xs">
            <span className="inline-flex items-center gap-1 rounded bg-teal-500/10 px-1.5 py-0.5 text-[11px] font-medium text-teal-700 dark:text-teal-300">
              <CheckCircle2 className="size-3" />
              {kpis.completedAppointments} Done
            </span>
            <span className="inline-flex items-center gap-1 rounded bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300">
              <Hourglass className="size-3" />
              {kpis.waitingAppointments} Waiting
            </span>
            {kpis.cancelledAppointments > 0 ? (
              <span className="rounded bg-rose-500/10 px-1.5 py-0.5 text-[11px] font-medium text-rose-700 dark:text-rose-300">
                {kpis.cancelledAppointments} Cancelled
              </span>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* 2. Total Collected Revenue */}
      <Card className="shadow-xs transition-shadow hover:shadow-md">
        <CardContent className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider leading-tight">
              Collections (LKR)
            </span>
            <div className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign className="size-3.5 sm:size-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex flex-wrap items-baseline justify-between gap-1">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpis.totalCollected}
            </div>
            {renderDelta(kpis.deltas.collectedPct)}
          </div>

          <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 pt-2.5 sm:pt-3 border-t border-border/60 text-[11px] sm:text-xs text-muted-foreground">
            <span>Invoiced: <strong className="text-foreground">{kpis.totalInvoiced}</strong></span>
            <span>Due: <strong className={cn(parseFloat(kpis.outstandingBalance) > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-foreground')}>{kpis.outstandingBalance}</strong></span>
          </div>
        </CardContent>
      </Card>

      {/* 3. Doctor Consultation Fee (LKR) */}
      <Card className="shadow-xs transition-shadow hover:shadow-md">
        <CardContent className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider leading-tight">
              Doctor Consultation Fee (LKR)
            </span>
            <div className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
              <Stethoscope className="size-3.5 sm:size-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpis.doctorConsultationFee}
            </div>
          </div>

          <div className="mt-3 sm:mt-4 flex items-center justify-between pt-2.5 sm:pt-3 border-t border-border/60 text-[11px] sm:text-xs text-muted-foreground">
            <span>Consultation charges</span>
          </div>
        </CardContent>
      </Card>

      {/* 4. Clinic / Facility Fee (LKR) */}
      <Card className="shadow-xs transition-shadow hover:shadow-md">
        <CardContent className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider leading-tight">
              Clinic / Facility Fee (LKR)
            </span>
            <div className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
              <Building2 className="size-3.5 sm:size-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpis.clinicFacilityFee}
            </div>
          </div>

          <div className="mt-3 sm:mt-4 flex items-center justify-between pt-2.5 sm:pt-3 border-t border-border/60 text-[11px] sm:text-xs text-muted-foreground">
            <span>Facility &amp; registration fees</span>
          </div>
        </CardContent>
      </Card>

      {/* 5. Additional Services (LKR) */}
      <Card className="shadow-xs transition-shadow hover:shadow-md">
        <CardContent className="p-3.5 sm:p-5">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] sm:text-xs font-medium text-muted-foreground uppercase tracking-wider leading-tight">
              Additional Services (LKR)
            </span>
            <div className="flex size-7 sm:size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Layers className="size-3.5 sm:size-4" />
            </div>
          </div>

          <div className="mt-2 sm:mt-3 flex items-baseline justify-between">
            <div className="text-xl sm:text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {kpis.additionalServicesFee}
            </div>
          </div>

          <div className="mt-3 sm:mt-4 flex items-center justify-between pt-2.5 sm:pt-3 border-t border-border/60 text-[11px] sm:text-xs text-muted-foreground">
            <span>Procedures, labs &amp; medicines</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
