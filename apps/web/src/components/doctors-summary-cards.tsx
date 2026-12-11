import { useEffect, useState } from 'react';
import { CalendarCheck2, CalendarDays, Stethoscope, Users } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { clinicTodayIso } from '@/features/sessions/utils/session-formatters';
import { api } from '@/lib/api';
import type { ConsultationSession } from '@/lib/clinic-types';

type Summary = {
  totalDoctors: number;
  doctors: number;
  sessions: number;
  appointments: number;
};

const PAGE_LIMIT = 200;
const MAX_PAGES = 10;

async function fetchSummary(): Promise<Summary> {
  const today = clinicTodayIso();
  const loadSessions = async () => {
    const all: ConsultationSession[] = [];
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const params = new URLSearchParams({
        status: 'ALL',
        from: today,
        to: today,
        limit: String(PAGE_LIMIT),
        offset: String(page * PAGE_LIMIT),
      });
      const res = await api<{ items: ConsultationSession[] }>(`/clinic/sessions?${params}`, { toast: false });
      all.push(...res.items);
      if (res.items.length < PAGE_LIMIT) break;
    }
    return all;
  };
  const apptParams = new URLSearchParams({ status: 'CONFIRMED', from: today, to: today, limit: '1' });
  const [doctorsRes, allSessions, appointments] = await Promise.all([
    api<{ total: number }>('/clinic/doctors?status=ALL&limit=1', { toast: false }),
    loadSessions(),
    api<{ total: number }>(`/clinic/appointments?${apptParams}`, { toast: false }),
  ]);
  // Every session planned for today counts, including open and closed ones, but not cancelled ones.
  const sessions = allSessions.filter((s) => s.status !== 'CANCELLED');
  return {
    totalDoctors: doctorsRes.total,
    doctors: new Set(sessions.map((s) => s.doctorId)).size,
    sessions: sessions.length,
    appointments: appointments.total,
  };
}

/** Today's doctor availability and workload, shown above the doctor directory. */
export function DoctorsSummaryCards({ refreshKey }: { refreshKey: number }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchSummary()
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        if (!cancelled) setSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const cards = [
    {
      icon: Users,
      iconBg: 'bg-primary/10 text-primary',
      cardClass: 'border-primary/25 bg-linear-to-br from-primary/10 via-card to-card',
      label: 'Total doctors',
      value: summary?.totalDoctors,
      hint: 'Registered doctors',
    },
    {
      icon: Stethoscope,
      iconBg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
      cardClass: 'border-emerald-500/25 bg-linear-to-br from-emerald-500/10 via-card to-card',
      label: 'Available today',
      value: summary?.doctors,
      hint: 'Doctors with sessions today',
    },
    {
      icon: CalendarDays,
      iconBg: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      cardClass: 'border-sky-500/25 bg-linear-to-br from-sky-500/10 via-card to-card',
      label: "Today's sessions",
      value: summary?.sessions,
      hint: 'Excludes cancelled sessions',
    },
    {
      icon: CalendarCheck2,
      iconBg: 'bg-violet-500/10 text-violet-600 dark:text-violet-400',
      cardClass: 'border-violet-500/25 bg-linear-to-br from-violet-500/10 via-card to-card',
      label: 'Appointments',
      value: summary?.appointments,
      hint: "Booked across today's sessions",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
      {cards.map(({ icon: Icon, iconBg, cardClass, label, value, hint }) => (
        <Card key={label} className={`shadow-none ${cardClass}`}>
          <CardContent className="flex items-center gap-2.5 p-3 sm:gap-3.5 sm:p-4">
            <div className={`flex size-8 shrink-0 items-center justify-center rounded-lg sm:size-10 sm:rounded-xl ${iconBg}`}>
              <Icon className="size-4 sm:size-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-muted-foreground sm:text-xs">{label}</p>
              {loading ? (
                <Skeleton className="mt-1 h-6 w-10 sm:h-7" />
              ) : (
                <p className="mt-0.5 text-lg font-bold tabular-nums leading-tight text-foreground sm:text-2xl">
                  {value ?? '—'}
                </p>
              )}
              <p className="mt-0.5 hidden truncate text-[11px] text-muted-foreground sm:block">{hint}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
