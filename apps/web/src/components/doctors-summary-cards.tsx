import { useEffect, useState } from 'react';
import { CalendarCheck2, CalendarDays, Stethoscope } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { clinicTodayIso } from '@/features/sessions/utils/session-formatters';
import { api } from '@/lib/api';
import type { ConsultationSession } from '@/lib/clinic-types';

type Summary = { doctors: number; sessions: number; appointments: number };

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
  const [allSessions, appointments] = await Promise.all([
    loadSessions(),
    api<{ total: number }>(`/clinic/appointments?${apptParams}`, { toast: false }),
  ]);
  // Every session planned for today counts, including open and closed ones, but not cancelled ones.
  const sessions = allSessions.filter((s) => s.status !== 'CANCELLED');
  return {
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
      icon: Stethoscope,
      label: 'Available doctors today',
      value: summary?.doctors,
      hint: 'Doctors with sessions today',
    },
    {
      icon: CalendarDays,
      label: "Today's sessions",
      value: summary?.sessions,
      hint: 'Excludes cancelled sessions',
    },
    {
      icon: CalendarCheck2,
      label: "Today's appointments",
      value: summary?.appointments,
      hint: "Booked across today's sessions",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {cards.map(({ icon: Icon, label, value, hint }) => (
        <Card key={label} className="shadow-none">
          <CardContent className="flex items-start gap-3 py-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-teal-500/10 text-teal-600 dark:text-teal-400">
              <Icon className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
              {loading ? (
                <Skeleton className="mt-1 h-8 w-12" />
              ) : (
                <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">{value ?? '—'}</p>
              )}
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
