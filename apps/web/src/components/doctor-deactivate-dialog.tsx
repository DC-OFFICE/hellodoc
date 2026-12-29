import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { api, ApiError } from '@/lib/api';
import type { Doctor } from '@/lib/clinic-types';

type FutureSessions = {
  unbookedCount: number;
  booked: Array<{ id: string; localDate: string; startAt: string; endAt: string; bookings: number }>;
};

function timeRange(startAt: string, endAt: string) {
  const fmt = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Colombo' });
  return `${fmt(startAt)}–${fmt(endAt)}`;
}

/**
 * Deactivating a doctor: future sessions without bookings can be cancelled in the same step.
 * Sessions that already have booked patients must be handled first in Sessions.
 */
export function DoctorDeactivateDialog({
  doctor,
  onOpenChange,
  onDeactivated,
}: {
  doctor: Doctor | null;
  onOpenChange: (open: boolean) => void;
  onDeactivated: (message: string) => void;
}) {
  const [future, setFuture] = useState<FutureSessions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFuture(null);
    setError(null);
    if (!doctor) return;
    api<FutureSessions>(`/clinic/doctors/${doctor.id}/future-sessions`, { toast: false })
      .then(setFuture)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load future sessions'));
  }, [doctor]);

  const blocked = Boolean(future && future.booked.length > 0);
  const bookedDates = future?.booked.map((s) => s.localDate).sort() ?? [];
  const bookedFrom = bookedDates[0] ?? '';
  const bookedTo = bookedDates[bookedDates.length - 1] ?? '';
  const viewSessionsParams = new URLSearchParams();
  if (doctor?.id) viewSessionsParams.set('doctorId', doctor.id);
  if (bookedFrom) viewSessionsParams.set('from', bookedFrom);
  if (bookedTo) viewSessionsParams.set('to', bookedTo);
  viewSessionsParams.set('status', 'ALL');
  const viewSessionsHref = `/sessions?${viewSessionsParams.toString()}`;

  const deactivate = async () => {
    if (!doctor || !future) return;
    setBusy(true);
    setError(null);
    try {
      const result = await api<{ cancelledSessions: number }>(`/clinic/doctors/${doctor.id}/deactivate`, {
        method: 'POST',
        json: { cancelFutureSessions: future.unbookedCount > 0 },
        toast: false,
      });
      onDeactivated(
        result.cancelledSessions > 0
          ? `${doctor.displayName} deactivated. Cancelled ${result.cancelledSessions} future session(s).`
          : `${doctor.displayName} deactivated.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Deactivation failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(doctor)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Deactivate {doctor?.displayName}</DialogTitle>
          <DialogDescription>
            Doctor won&apos;t accept new bookings or scheduled sessions.
          </DialogDescription>
        </DialogHeader>

        {!future && !error ? <p className="text-sm text-muted-foreground">Checking sessions…</p> : null}

        {future ? (
          <div className="space-y-3 text-sm">
            {future.unbookedCount > 0 ? (
              <p className="text-muted-foreground">
                <strong className="text-foreground">{future.unbookedCount}</strong> unbooked session(s) will be
                cancelled and weekly schedules paused.
              </p>
            ) : null}
            {future.unbookedCount === 0 && !blocked ? (
              <p className="text-muted-foreground">No upcoming sessions.</p>
            ) : null}
            {blocked ? (
              <div className="space-y-2 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-3.5 text-amber-900 backdrop-blur-sm dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <p className="font-medium">
                  {future.booked.length} session(s) have booked patients. Cancel or reschedule them first:
                </p>
                <ul className="max-h-32 space-y-1 overflow-y-auto text-xs">
                  {future.booked.map((s) => {
                    const sessionParams = new URLSearchParams({
                      ...(doctor?.id ? { doctorId: doctor.id } : {}),
                      from: s.localDate,
                      to: s.localDate,
                      status: 'ALL',
                      detail: s.id,
                    });
                    return (
                      <li key={s.id}>
                        <Link className="underline" to={`/sessions?${sessionParams.toString()}`}>
                          {s.localDate} · {timeRange(s.startAt, s.endAt)}
                        </Link>{' '}
                        · {s.bookings} booking(s)
                      </li>
                    );
                  })}
                </ul>
                <Link className="inline-block text-xs font-medium underline" to={viewSessionsHref}>
                  View sessions →
                </Link>
              </div>
            ) : null}
          </div>
        ) : null}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer rounded-full border-white/80 bg-white/70 px-4 text-xs font-semibold backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
            disabled={busy}
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-9 cursor-pointer rounded-full px-4 text-xs font-semibold"
            disabled={busy || !future || blocked}
            onClick={() => void deactivate()}
          >
            {busy
              ? 'Deactivating…'
              : future && future.unbookedCount > 0
                ? `Cancel ${future.unbookedCount} & deactivate`
                : 'Deactivate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
