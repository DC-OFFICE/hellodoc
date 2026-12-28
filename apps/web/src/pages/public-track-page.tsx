import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Clock, HeartPulse, Users } from 'lucide-react';
import { HelloDocPatternOverlay } from '@/components/hellodoc-pattern-overlay';
import { GLASS_ICON_CIRCLE, LIQUID_GLASS_CARD } from '@/features/dashboard/glass';
import { formatSessionDate } from '@/features/sessions/utils/session-formatters';
import { notify } from '@/lib/notify';

type TrackSnapshot = {
  revision: number;
  clinicName: string;
  doctorDisplayName: string | null;
  localDate: string;
  startAt: string;
  endAt: string;
  timezone?: string;
  sessionStatus: string;
  doctorArrived?: boolean;
  doctorArrivedAt?: string | null;
  yourQueueNumber: number;
  yourQueueDisplay: string;
  yourState: string | null;
  appointmentStatus: string;
  nowServingNumber: number | null;
  nowServingDisplay: string | null;
  nowServingState: string | null;
  peopleAhead: number | null;
  estimate: {
    available: boolean;
    minutesLow?: number | null;
    minutesHigh?: number | null;
    estimatedAtLow?: string | null;
    estimatedAtHigh?: string | null;
    timeLabel?: string | null;
    label: string;
    reason?: string | null;
  };
  updatedAt: string;
};

function formatClock(iso: string, timeZone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone ?? 'Asia/Colombo',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

export function PublicTrackPage() {
  const { token: rawToken } = useParams();
  const token = rawToken ? rawToken.trim().replace(/[.,;:!?)]+$/, '') : undefined;
  const [data, setData] = useState<TrackSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<'live' | 'polling' | 'offline'>('polling');
  const lastToastRef = useRef<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_BASE}/public/track/${encodeURIComponent(token)}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        const message = 'This tracking link is invalid or expired.';
        setError(message);
        setData(null);
        if (lastToastRef.current !== message) {
          lastToastRef.current = message;
          notify.validation(message);
        }
        return;
      }
      const json = (await res.json()) as TrackSnapshot;
      setData(json);
      setError(null);
      lastToastRef.current = null;
    } catch {
      const message = 'Unable to refresh tracking status.';
      setError(message);
      setConnection('offline');
      if (lastToastRef.current !== message) {
        lastToastRef.current = message;
        notify.error(message);
      }
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!token) return;
    let es: EventSource | null = null;
    let pollTimer: number | undefined;

    const startPolling = () => {
      setConnection('polling');
      window.clearInterval(pollTimer);
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') void load();
      }, 12_000);
    };

    try {
      es = new EventSource(`${API_BASE}/public/track/${encodeURIComponent(token)}/events`);
      es.onopen = () => setConnection('live');
      es.addEventListener('queue', () => void load());
      es.onmessage = () => void load();
      es.onerror = () => {
        es?.close();
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      es?.close();
      window.clearInterval(pollTimer);
    };
  }, [token, load]);

  if (error && !data) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md items-center px-4">
        <div className="w-full rounded-2xl border border-border bg-card text-card-foreground p-6 text-center shadow-sm">
          <p className="text-lg font-semibold text-foreground">Link unavailable</p>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading your appointment…
      </div>
    );
  }

  const doctorArrived = data.doctorArrived ?? data.sessionStatus === 'OPEN';

  return (
    <div className="relative min-h-screen overflow-hidden bg-background px-4 py-10">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-20 -right-20 h-[540px] w-[540px] rounded-full blur-3xl"
          style={{ backgroundColor: 'rgba(125, 211, 252, 0.35)' }}
        />
        <div
          className="absolute -right-16 -bottom-24 h-[620px] w-[660px] rounded-full blur-3xl"
          style={{ backgroundColor: 'rgba(59, 130, 246, 0.25)' }}
        />
        <div
          className="absolute top-1/3 right-[12%] h-[420px] w-[420px] rounded-full blur-3xl"
          style={{ backgroundColor: 'rgba(147, 197, 253, 0.25)' }}
        />
        <div
          className="absolute -bottom-24 -left-20 h-[360px] w-[380px] rounded-full blur-3xl"
          style={{ backgroundColor: 'rgba(59, 130, 246, 0.20)' }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-md space-y-4">
        <header className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3 py-1 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]">
            <span className="flex size-5 items-center justify-center rounded-full bg-[#2563EB] text-white">
              <HeartPulse className="size-3" />
            </span>
            <span className="text-[11px] font-bold tracking-[0.18em] text-[#2563EB] uppercase dark:text-sky-400">
              HelloDoc
            </span>
          </div>
          <h1 className="mt-2.5 text-xl font-bold tracking-tight text-foreground">{data.clinicName}</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {data.doctorDisplayName}
            {data.startAt && data.endAt
              ? ` · ${formatClock(data.startAt, data.timezone)} – ${formatClock(data.endAt, data.timezone)}`
              : ''}
          </p>
        </header>

        {doctorArrived ? (
          <section className="flex items-center gap-3 rounded-2xl border border-emerald-300/70 bg-emerald-50/85 px-4 py-3 text-emerald-900 backdrop-blur-md dark:border-emerald-500/30 dark:bg-emerald-500/12 dark:text-emerald-200">
            <div className={GLASS_ICON_CIRCLE}>
              <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="text-sm">
              <p className="font-semibold">Doctor has arrived</p>
              <p className="text-xs opacity-90">
                {data.doctorArrivedAt
                  ? `Arrived at ${formatClock(data.doctorArrivedAt, data.timezone)}`
                  : 'Consultation session is active'}
              </p>
            </div>
          </section>
        ) : (
          <section className="flex items-center gap-3 rounded-2xl border border-amber-300/70 bg-amber-50/85 px-4 py-3 text-amber-900 backdrop-blur-md dark:border-amber-500/30 dark:bg-amber-500/12 dark:text-amber-200">
            <div className={GLASS_ICON_CIRCLE}>
              <Clock className="size-4 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="text-sm">
              <p className="font-semibold">Doctor has not arrived yet</p>
              <p className="text-xs opacity-90">
                Scheduled start: {formatClock(data.startAt, data.timezone)}. Your estimated time
                will update as soon as the doctor arrives.
              </p>
            </div>
          </section>
        )}

        <section
          className="relative overflow-hidden rounded-3xl border border-white/30 bg-gradient-to-br from-[#2563EB] via-[#2563EB] to-[#0EA5E9] p-6 text-center text-white shadow-[0_14px_34px_rgba(37,99,235,0.28)] ring-1 ring-white/20 backdrop-blur-xl"
        >
          <HelloDocPatternOverlay className="opacity-20 text-white!" />
          <div className="relative z-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/85">
              Your appointment number
            </p>
            <p className="mt-2 font-mono text-5xl font-bold tracking-wider text-white">
              #{data.yourQueueDisplay}
            </p>
            <div className="mt-3 flex items-center justify-center gap-2 text-xs text-white/85">
              <span>{formatSessionDate(data.localDate, data.timezone)}</span>
              <span>·</span>
              <span className="inline-flex items-center rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 font-semibold text-white backdrop-blur-sm">
                {data.yourState ?? data.appointmentStatus}
              </span>
            </div>
          </div>
        </section>

        <section className={`${LIQUID_GLASS_CARD} p-6`}>
          <div className="grid grid-cols-2 divide-x divide-slate-200/70 text-center dark:divide-white/10">
            <div className="pr-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Now serving
              </p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-foreground">
                {data.nowServingDisplay ? `#${data.nowServingDisplay}` : '—'}
              </p>
            </div>
            <div className="pl-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Estimated time
              </p>
              {data.estimate.available ? (
                <div className="mt-1.5">
                  {data.estimate.timeLabel ? (
                    <p className="text-lg font-semibold text-foreground">
                      {data.estimate.timeLabel}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">{data.estimate.label}</p>
                </div>
              ) : (
                <p className="mt-2 text-sm font-medium text-muted-foreground">
                  {data.estimate.label || 'Estimated time currently unavailable'}
                </p>
              )}
            </div>
          </div>
          {data.peopleAhead != null ? (
            <div className="mt-4 flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/15 bg-[#2563EB]/[0.06] px-3 py-1 text-xs font-medium text-[#2563EB] dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-300">
                <Users className="size-3.5" />
                About {data.peopleAhead} patient{data.peopleAhead === 1 ? '' : 's'} ahead
              </span>
            </div>
          ) : null}
          {data.sessionStatus === 'PAUSED' || data.sessionStatus === 'DELAYED' ? (
            <p className="mt-3 rounded-2xl bg-amber-500/10 px-3 py-2 text-center text-sm text-amber-700 dark:text-amber-300">
              Session is currently {data.sessionStatus.toLowerCase()}. Times may change.
            </p>
          ) : null}
        </section>

        <footer className="space-y-2 pt-1 text-center text-xs text-muted-foreground">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-3 py-1 backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]">
            <span
              className={
                connection === 'live'
                  ? 'size-2 animate-pulse rounded-full bg-emerald-500'
                  : connection === 'polling'
                    ? 'size-2 rounded-full bg-amber-500'
                    : 'size-2 rounded-full bg-rose-500'
              }
            />
            <span>Updates automatically · {connection}</span>
          </div>
          <p>Last updated {new Date(data.updatedAt).toLocaleTimeString()}</p>
          <p>
            Waiting times are estimates. Emergencies and consultation length can affect timing.
          </p>
        </footer>
      </div>
    </div>
  );
}
