import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Info,
  Pause,
  PauseCircle,
  PhoneCall,
  Play,
  Radio,
  RotateCcw,
  SkipForward,
  Stethoscope,
  Users,
} from 'lucide-react';
import {
  AppointmentBookingDialog,
  type AppointmentBookingDefaults,
} from '@/components/appointment-booking-dialog';
import { DoctorAvatar } from '@/components/doctor-avatar';
import { SessionDetailDialog } from '@/features/sessions/components/SessionDetailDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { api, ApiError } from '@/lib/api';

type QueueEntry = {
  id: string;
  appointmentId: string;
  queueNumber: number;
  queueDisplay: string;
  state: string;
  patientFullName: string | null;
  patientNumber: string | null;
  patientAgeYears?: number | null;
  patientSex?: string | null;
  checkedInAt: string | null;
  heldAt: string | null;
  holdReason: string | null;
  skippedAt: string | null;
  skipReason: string | null;
};

type QueueActivityEvent = {
  id: string;
  eventType: string;
  queueEntryId: string | null;
  queueDisplay: string | null;
  patientFullName: string | null;
  patientNumber: string | null;
  reason: string | null;
  createdAt: string;
};

type QueueBoard = {
  revision: number;
  session: {
    id: string;
    doctorId: string | null;
    doctorDisplayName: string | null;
    localDate: string;
    startAt: string;
    endAt: string;
    status: string;
    capacity: number;
  };
  currentCalled: QueueEntry | null;
  currentInService: QueueEntry | null;
  waiting: QueueEntry[];
  called: QueueEntry[];
  inService: QueueEntry[];
  completed: QueueEntry[];
  held: QueueEntry[];
  skipped: QueueEntry[];
  reserved: QueueEntry[];
  events?: QueueActivityEvent[];
};

const DEFAULT_PAUSE_REASONS = [
  'Doctor stepped out / emergency',
  'Short break / refreshment',
  'Equipment or system issue',
  'Waiting for lab / diagnostic results',
];

const HOLD_REASONS = [
  'Waiting for lab / diagnostic report',
  'Patient stepped outside',
  'Document / payment verification',
  'Patient requested later turn',
] as const;

const SKIP_REASONS = [
  'Patient did not respond when called',
  'Patient stepped out temporarily',
  'Not ready for consultation',
  'Patient requested to be skipped',
] as const;

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api';

function formatPatientSex(sex: string | null | undefined): string | null {
  if (!sex || sex === 'UNKNOWN') return null;
  return sex.charAt(0).toUpperCase() + sex.slice(1).toLowerCase();
}

function formatPatientDetails(entry: QueueEntry): string[] {
  const parts: string[] = [];
  if (entry.patientNumber) parts.push(entry.patientNumber);
  if (typeof entry.patientAgeYears === 'number') parts.push(`${entry.patientAgeYears} years`);
  const sex = formatPatientSex(entry.patientSex);
  if (sex) parts.push(sex);
  return parts;
}

export function SessionQueuePage() {
  const { id } = useParams();
  const [board, setBoard] = useState<QueueBoard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [skipTarget, setSkipTarget] = useState<QueueEntry | null>(null);
  const [skipReasonChoice, setSkipReasonChoice] = useState<string>(SKIP_REASONS[0]);
  const [skipCustomReason, setSkipCustomReason] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDefaults, setBookingDefaults] = useState<AppointmentBookingDefaults | undefined>(
    undefined,
  );
  const [pauseDialogOpen, setPauseDialogOpen] = useState(false);
  const [pauseReasons, setPauseReasons] = useState<string[]>(DEFAULT_PAUSE_REASONS);
  const [pauseReasonChoice, setPauseReasonChoice] = useState<string>(DEFAULT_PAUSE_REASONS[0]);
  const [pauseCustomReason, setPauseCustomReason] = useState('');
  const [holdTarget, setHoldTarget] = useState<QueueEntry | null>(null);
  const [holdReasonChoice, setHoldReasonChoice] = useState<string>(HOLD_REASONS[0]);
  const [holdCustomReason, setHoldCustomReason] = useState('');
  const [connection, setConnection] = useState<'live' | 'polling' | 'offline'>('polling');
  const [secondaryTab, setSecondaryTab] = useState<'booked' | 'held' | 'skipped'>('booked');
  const revisionRef = useRef(0);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const data = await api<QueueBoard>(`/clinic/sessions/${id}/queue`);
      setBoard(data);
      revisionRef.current = data.revision;
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load queue');
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api<Array<{ id: string; name: string }>>('/clinic/catalog/pause-reasons', { toast: false })
      .then((items) => {
        if (items && items.length > 0) {
          const names = items.map((i) => i.name);
          setPauseReasons(names);
          setPauseReasonChoice(names[0]!);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!id) return;
    let es: EventSource | null = null;
    let pollTimer: number | undefined;
    let stopped = false;

    const startPolling = () => {
      setConnection('polling');
      window.clearInterval(pollTimer);
      pollTimer = window.setInterval(() => {
        if (document.visibilityState === 'visible') void load();
      }, 12_000);
    };

    try {
      es = new EventSource(`${API_BASE}/clinic/sessions/${id}/queue/events`, {
        withCredentials: true,
      });
      es.onopen = () => setConnection('live');
      es.onmessage = () => {
        void load();
      };
      es.addEventListener('queue', () => void load());
      es.onerror = () => {
        es?.close();
        setConnection('polling');
        startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      stopped = true;
      es?.close();
      window.clearInterval(pollTimer);
      void stopped;
    };
  }, [id, load]);

  const run = async (fn: () => Promise<QueueBoard>) => {
    setBusy(true);
    setError(null);
    try {
      const data = await fn();
      setBoard(data);
      revisionRef.current = data.revision;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Action failed');
      await load();
    } finally {
      setBusy(false);
    }
  };

  if (!board && !error) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (error && !board) return <p className="text-sm text-red-700">{error}</p>;
  if (!board) return null;

  // An open session can be completed manually; it also closes automatically after its end time.
  const canComplete = ['OPEN', 'PAUSED', 'DELAYED'].includes(board.session.status);
  const patientWithDoctor = board.called.length > 0 || board.inService.length > 0;
  const unseenCount = board.waiting.length + board.reserved.length + board.held.length + board.skipped.length;

  const EntryRow = ({
    entry,
    index,
    actions,
  }: {
    entry: QueueEntry;
    index?: number;
    actions?: ReactNode;
  }) => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-card px-3.5 py-2.5 transition-colors hover:bg-muted/20">
      <div className="flex min-w-0 items-center gap-3">
        {typeof index === 'number' ? (
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary tabular-nums">
            {index + 1}
          </span>
        ) : null}
        <p className="font-mono text-base font-bold tracking-wide text-foreground tabular-nums">
          #{entry.queueDisplay}
        </p>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {entry.patientFullName ?? 'Patient'}
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {formatPatientDetails(entry).map((part, idx) => (
              <span key={part} className={idx === 0 && entry.patientNumber ? 'font-mono' : undefined}>
                {idx > 0 ? <span className="mr-1.5 text-border">|</span> : null}
                {part}
              </span>
            ))}
          </p>
          {entry.state === 'HELD' && (entry.holdReason || entry.heldAt) ? (
            <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
              Hold: {entry.holdReason || 'No reason recorded'}
              {entry.heldAt ? ` · ${new Date(entry.heldAt).toLocaleString()}` : ''}
            </p>
          ) : null}
          {entry.state === 'SKIPPED' && (entry.skipReason || entry.skippedAt) ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Skipped: {entry.skipReason || 'No reason recorded'}
              {entry.skippedAt ? ` · ${new Date(entry.skippedAt).toLocaleString()}` : ''}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );

  const nowPrimary = board.currentInService ?? board.currentCalled;
  const nowPrimaryLabel = board.currentInService ? 'IN SERVICE' : board.currentCalled ? 'CALLED' : null;
  const secondaryList =
    secondaryTab === 'booked'
      ? board.reserved
      : secondaryTab === 'held'
        ? board.held
        : board.skipped;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {board.session.doctorId ? (
            <DoctorAvatar
              doctorId={board.session.doctorId}
              displayName={board.session.doctorDisplayName ?? 'Doctor'}
              status={board.session.status === 'OPEN' ? 'ACTIVE' : undefined}
              size="xl"
            />
          ) : null}
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {board.session.doctorDisplayName}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Session: {board.session.localDate} · status {board.session.status}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge
                tone={board.session.status === 'OPEN' ? 'active' : 'pending'}
                className="gap-1.5 font-semibold"
              >
                <span
                  className={
                    board.session.status === 'OPEN'
                      ? 'size-1.5 rounded-full bg-emerald-500'
                      : 'size-1.5 rounded-full bg-amber-500'
                  }
                />
                {board.session.status}
              </Badge>
              <Badge tone="default" className="gap-1.5 font-semibold">
                <Radio className="size-3" />
                {connection.toUpperCase()}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="gap-1.5"
            onClick={() => setDetailOpen(true)}
          >
            <Info className="size-4 text-muted-foreground" />
            Session detail
          </Button>
          {board.session.status === 'SCHEDULED' || board.session.status === 'DELAYED' ? (
            <Button
              type="button"
              disabled={busy}
              className="gap-1.5"
              onClick={() => void run(() => api(`/clinic/sessions/${id}/open`, { method: 'POST', json: {} }))}
            >
              <Play className="size-4" />
              Open session
            </Button>
          ) : null}
          {board.session.status === 'OPEN' ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              className="gap-1.5"
              onClick={() => {
                setPauseReasonChoice(pauseReasons[0] ?? 'OTHER');
                setPauseCustomReason('');
                setPauseDialogOpen(true);
              }}
            >
              <Pause className="size-4 text-muted-foreground" />
              Pause
            </Button>
          ) : null}
          {board.session.status === 'PAUSED' || board.session.status === 'DELAYED' ? (
            <Button
              type="button"
              disabled={busy}
              className="gap-1.5"
              onClick={() => void run(() => api(`/clinic/sessions/${id}/resume`, { method: 'POST', json: {} }))}
            >
              <Play className="size-4" />
              Resume
            </Button>
          ) : null}
          <Button
            type="button"
            disabled={busy || board.session.status !== 'OPEN'}
            className="gap-1.5"
            onClick={() =>
              void run(() => api(`/clinic/sessions/${id}/queue/call-next`, { method: 'POST', json: {} }))
            }
          >
            <Play className="size-4" />
            Call Next
          </Button>
          {canComplete ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy || patientWithDoctor}
              title={patientWithDoctor ? 'Finish the current consultation first' : undefined}
              className="gap-1.5"
              onClick={() => setConfirmComplete(true)}
            >
              <CheckCircle2 className="size-4 text-primary" />
              Complete session
            </Button>
          ) : null}
        </div>
      </div>

      {/* Patient Flow Strip */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/80 bg-card px-4 py-2.5 text-xs">
        <span className="mr-1 flex items-center gap-1.5 font-medium text-muted-foreground">
          <Users className="size-3.5" />
          Patient Flow:
        </span>
        <span
          className={
            board.reserved.length > 0
              ? 'inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 font-medium text-foreground'
              : 'inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-muted-foreground'
          }
        >
          <Calendar className="size-3.5" />
          Booked ({board.reserved.length})
        </span>
        <ArrowRight className="size-3.5 text-muted-foreground" />
        <span
          className={
            board.waiting.length > 0
              ? 'inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 font-medium text-foreground'
              : 'inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-muted-foreground'
          }
        >
          <Users className="size-3.5" />
          Waiting ({board.waiting.length})
        </span>
        <ArrowRight className="size-3.5 text-muted-foreground" />
        <span
          className={
            board.called.length > 0
              ? 'inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 font-semibold text-primary'
              : 'inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-muted-foreground'
          }
        >
          <PhoneCall className="size-3.5" />
          Called ({board.called.length})
        </span>
        <ArrowRight className="size-3.5 text-muted-foreground" />
        <span
          className={
            board.inService.length > 0
              ? 'inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 font-semibold text-primary'
              : 'inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-muted-foreground'
          }
        >
          <Stethoscope className="size-3.5" />
          In service ({board.inService.length})
        </span>
        <ArrowRight className="size-3.5 text-muted-foreground" />
        <span
          className={
            board.completed.length > 0
              ? 'inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-700 dark:text-emerald-300'
              : 'inline-flex items-center gap-1.5 rounded-md bg-muted/50 px-2.5 py-1 text-muted-foreground'
          }
        >
          <CheckCircle2 className="size-3.5" />
          Completed ({board.completed.length})
        </span>
      </div>

      <Dialog open={confirmComplete && canComplete} onOpenChange={setConfirmComplete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Complete session</DialogTitle>
            <DialogDescription>
              Close this session?
              {unseenCount > 0
                ? ` ${unseenCount} unseen patient(s) will be marked no-show.`
                : ' All patients seen.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmComplete(false)}
            >
              Keep open
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => {
                setConfirmComplete(false);
                void run(() =>
                  api(`/clinic/sessions/${id}/close`, {
                    method: 'POST',
                    json: { unresolvedPolicy: 'MARK_NO_SHOW', note: 'Completed by staff' },
                  }),
                );
              }}
            >
              Complete session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="shadow-none lg:col-span-5 lg:h-[240px]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pt-4 pb-2.5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <PhoneCall className="size-4 text-primary" />
              Now
            </h2>
            {board.currentInService ? (
              <Badge tone="active" className="gap-1.5 font-medium">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                In Service
              </Badge>
            ) : board.currentCalled ? (
              <Badge tone="pending" className="gap-1.5 font-medium">
                <span className="size-1.5 rounded-full bg-amber-500" />
                Called
              </Badge>
            ) : (
              <Badge tone="default">Idle</Badge>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5 px-5 pt-0 pb-4">
            <div className="rounded-xl border border-primary/15 bg-primary/5 px-4 py-3">
              {nowPrimary ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
                      {nowPrimaryLabel}
                    </p>
                    <p className="mt-0.5 font-mono text-3xl font-bold tracking-tight text-primary tabular-nums">
                      #{nowPrimary.queueDisplay}
                    </p>
                  </div>
                  <div className="min-w-0 text-left sm:text-right">
                    <p className="truncate text-base font-semibold text-foreground">
                      {nowPrimary.patientFullName ?? 'Patient'}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:justify-end">
                      {formatPatientDetails(nowPrimary).map((part, idx) => (
                        <span
                          key={part}
                          className={idx === 0 && nowPrimary.patientNumber ? 'font-mono' : undefined}
                        >
                          {idx > 0 ? <span className="mr-1.5 text-border">|</span> : null}
                          {part}
                        </span>
                      ))}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="py-2 text-center">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    No active patient
                  </p>
                  <p className="mt-0.5 font-mono text-2xl font-semibold text-muted-foreground">—</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 divide-x divide-border rounded-lg border border-border/80 bg-muted/20">
              <div className="px-3 py-2 text-center">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  Called
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold text-primary tabular-nums">
                  {board.currentCalled ? `#${board.currentCalled.queueDisplay}` : '—'}
                </p>
              </div>
              <div className="px-3 py-2 text-center">
                <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  In service
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                  {board.currentInService ? `#${board.currentInService.queueDisplay}` : '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none lg:col-span-7 lg:h-[240px]">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 px-5 pt-4 pb-2.5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Users className="size-4 text-primary" />
              Waiting ({board.waiting.length})
            </h2>
            {board.waiting[0] ? (
              <Badge tone="default" className="font-mono">
                Next: #{board.waiting[0].queueDisplay}
              </Badge>
            ) : null}
          </CardHeader>
          <CardContent className="flex-1 space-y-2 overflow-y-auto px-5 pt-0 pb-4">
            {board.waiting.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                No checked-in patients waiting.
              </p>
            ) : (
              board.waiting.map((entry, index) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  index={index}
                  actions={
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        className="gap-1.5"
                        onClick={() => {
                          setHoldReasonChoice(HOLD_REASONS[0]);
                          setHoldCustomReason('');
                          setHoldTarget(entry);
                        }}
                      >
                        <Pause className="size-3.5 text-muted-foreground" />
                        Hold
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        className="gap-1.5"
                        onClick={() => {
                          setSkipReasonChoice(SKIP_REASONS[0]);
                          setSkipCustomReason('');
                          setSkipTarget(entry);
                        }}
                      >
                        <SkipForward className="size-3.5 text-muted-foreground" />
                        Skip
                      </Button>
                    </>
                  }
                />
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="shadow-none lg:col-span-5 lg:h-[270px]">
          <CardHeader className="px-5 pt-4 pb-2.5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Stethoscope className="size-4 text-primary" />
              Called / In service
              <span className="text-sm font-normal text-muted-foreground">(Current session)</span>
            </h2>
          </CardHeader>
          <CardContent className="flex-1 space-y-2 overflow-y-auto px-5 pt-0 pb-4">
            {[...board.called, ...board.inService].length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                No patient currently called or in service.
              </p>
            ) : (
              [...board.called, ...board.inService].map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  actions={
                    entry.state === 'CALLED' ? (
                      <>
                        <Button
                          size="sm"
                          disabled={busy}
                          className="gap-1.5"
                          onClick={() =>
                            void run(() =>
                              api(`/clinic/queue/${entry.id}/start-turn`, { method: 'POST', json: {} }),
                            )
                          }
                        >
                          <Play className="size-3.5" />
                          Start consultation
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          className="gap-1.5"
                          onClick={() => {
                            setSkipReasonChoice(SKIP_REASONS[0]);
                            setSkipCustomReason('');
                            setSkipTarget(entry);
                          }}
                        >
                          <SkipForward className="size-3.5 text-muted-foreground" />
                          Skip
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        disabled={busy}
                        className="gap-1.5"
                        onClick={() =>
                          void run(() =>
                            api(`/clinic/queue/${entry.id}/finish-turn`, { method: 'POST', json: {} }),
                          )
                        }
                      >
                        <CheckCircle2 className="size-3.5" />
                        Complete consultation
                      </Button>
                    )
                  }
                />
              ))
            )}
          </CardContent>
        </Card>

        <Card className="shadow-none lg:col-span-7 lg:h-[270px]">
          <CardHeader className="space-y-2.5 px-5 pt-4 pb-2.5">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Calendar className="size-4 text-primary" />
              Booked (not checked in) / Held / Skipped
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1 rounded-lg bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setSecondaryTab('booked')}
                  className={
                    secondaryTab === 'booked'
                      ? 'cursor-pointer rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-xs'
                      : 'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                  }
                >
                  Booked ({board.reserved.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSecondaryTab('held')}
                  className={
                    secondaryTab === 'held'
                      ? 'cursor-pointer rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-xs'
                      : 'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                  }
                >
                  Hold ({board.held.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSecondaryTab('skipped')}
                  className={
                    secondaryTab === 'skipped'
                      ? 'cursor-pointer rounded-md bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground shadow-xs'
                      : 'cursor-pointer rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
                  }
                >
                  Skipped ({board.skipped.length})
                </button>
              </div>
              <Badge
                tone="active"
                className="gap-1 font-medium"
                title={
                  board.completed.length
                    ? `Completed: ${board.completed.map((c) => `#${c.queueDisplay}`).join(', ')}`
                    : undefined
                }
              >
                <CheckCircle2 className="size-3" />
                Completed ({board.completed.length})
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex-1 space-y-2 overflow-y-auto px-5 pt-0 pb-4">
            {secondaryList.length === 0 ? (
              <p className="py-3 text-center text-sm text-muted-foreground">
                {secondaryTab === 'booked'
                  ? 'No booked patients waiting to check in.'
                  : secondaryTab === 'held'
                    ? 'No patients currently on hold.'
                    : 'No skipped patients.'}
              </p>
            ) : (
              secondaryList.map((entry) => (
                <EntryRow
                  key={entry.id}
                  entry={entry}
                  actions={
                    <>
                      {entry.state === 'RESERVED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          className="gap-1.5"
                          onClick={() =>
                            void run(() =>
                              api(`/clinic/appointments/${entry.appointmentId}/check-in`, {
                                method: 'POST',
                                json: {},
                              }),
                            )
                          }
                        >
                          <CheckCircle2 className="size-3.5 text-primary" />
                          Check in
                        </Button>
                      ) : null}
                      {entry.state === 'HELD' || entry.state === 'SKIPPED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          className="gap-1.5"
                          onClick={() =>
                            void run(() =>
                              api(`/clinic/queue/${entry.id}/restore`, { method: 'POST', json: {} }),
                            )
                          }
                        >
                          <RotateCcw className="size-3.5 text-muted-foreground" />
                          Restore
                        </Button>
                      ) : null}
                    </>
                  }
                />
              ))
            )}
            {board.completed.length ? (
              <p className="pt-2 text-xs text-muted-foreground">
                Completed: {board.completed.map((c) => `#${c.queueDisplay}`).join(', ')}
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Skip Patient Reason Dialog */}
      <Dialog
        open={Boolean(skipTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setSkipTarget(null);
            setSkipCustomReason('');
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <SkipForward className="size-5 text-muted-foreground" />
              Skip Patient
            </DialogTitle>
            <DialogDescription>
              {skipTarget ? (
                <>
                  Skip{' '}
                  <span className="font-mono font-semibold text-foreground">
                    #{skipTarget.queueDisplay}
                  </span>
                  {skipTarget.patientFullName ? ` (${skipTarget.patientFullName})` : ''}? Can be restored
                  later.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="skip-patient-reason-select">Reason *</Label>
              <select
                id="skip-patient-reason-select"
                value={skipReasonChoice}
                onChange={(e) => setSkipReasonChoice(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                {SKIP_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
                <option value="OTHER">Other (specify)</option>
              </select>
            </div>
            {skipReasonChoice === 'OTHER' ? (
              <div className="space-y-1.5">
                <Label htmlFor="skip-patient-custom-reason">Custom Reason *</Label>
                <Input
                  id="skip-patient-custom-reason"
                  placeholder="Enter reason (min 3 characters)"
                  value={skipCustomReason}
                  onChange={(e) => setSkipCustomReason(e.target.value)}
                  autoFocus
                />
                {skipCustomReason.trim().length > 0 && skipCustomReason.trim().length < 3 ? (
                  <p className="text-xs text-destructive">Reason must be at least 3 characters.</p>
                ) : null}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setSkipTarget(null);
                setSkipCustomReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                busy ||
                (skipReasonChoice === 'OTHER' && skipCustomReason.trim().length < 3)
              }
              onClick={() => {
                if (!skipTarget) return;
                const targetId = skipTarget.id;
                const reason =
                  skipReasonChoice === 'OTHER' ? skipCustomReason.trim() : skipReasonChoice;
                void run(() =>
                  api(`/clinic/queue/${targetId}/skip`, {
                    method: 'POST',
                    json: { reason },
                  }),
                ).then(() => {
                  setSkipTarget(null);
                  setSkipCustomReason('');
                });
              }}
            >
              Confirm Skip
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SessionDetailDialog
        open={detailOpen}
        onOpenChange={setDetailOpen}
        sessionId={id ?? null}
        onUpdated={() => void load()}
        onBookAppointment={(session) => {
          setBookingDefaults({ sessionId: session.id, doctorId: session.doctorId });
          setBookingOpen(true);
        }}
      />

      <AppointmentBookingDialog
        open={bookingOpen}
        onOpenChange={setBookingOpen}
        defaults={bookingDefaults}
        onBooked={() => void load()}
      />

      {/* Pause Session Reason Dialog */}
      <Dialog open={pauseDialogOpen} onOpenChange={setPauseDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PauseCircle className="size-5 text-amber-600" />
              Pause Session
            </DialogTitle>
            <DialogDescription>
              Select a reason for pausing this session.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="pause-session-reason-select">Reason *</Label>
              <select
                id="pause-session-reason-select"
                value={pauseReasonChoice}
                onChange={(e) => setPauseReasonChoice(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                {pauseReasons.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
                <option value="OTHER">Other (specify)</option>
              </select>
            </div>
            {pauseReasonChoice === 'OTHER' ? (
              <div className="space-y-1.5">
                <Label htmlFor="pause-session-custom-reason">Custom Reason *</Label>
                <Input
                  id="pause-session-custom-reason"
                  placeholder="Enter reason (min 3 characters)"
                  value={pauseCustomReason}
                  onChange={(e) => setPauseCustomReason(e.target.value)}
                  autoFocus
                />
                {pauseCustomReason.trim().length > 0 && pauseCustomReason.trim().length < 3 ? (
                  <p className="text-xs text-destructive">Reason must be at least 3 characters.</p>
                ) : null}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setPauseDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                busy ||
                (pauseReasonChoice === 'OTHER' && pauseCustomReason.trim().length < 3)
              }
              onClick={() => {
                const reason =
                  pauseReasonChoice === 'OTHER' ? pauseCustomReason.trim() : pauseReasonChoice;
                void run(() =>
                  api(`/clinic/sessions/${id}/pause`, {
                    method: 'POST',
                    json: { reason },
                  }),
                ).then(() => {
                  setPauseDialogOpen(false);
                  setPauseCustomReason('');
                });
              }}
            >
              Confirm Pause
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Hold Patient Reason Dialog */}
      <Dialog
        open={Boolean(holdTarget)}
        onOpenChange={(open) => {
          if (!open) setHoldTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Place Patient on Hold</DialogTitle>
            <DialogDescription>
              Place{' '}
              <strong className="text-foreground">
                #{holdTarget?.queueDisplay} {holdTarget?.patientFullName}
              </strong>{' '}
              on hold.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="hold-patient-reason-select">Reason *</Label>
              <select
                id="hold-patient-reason-select"
                value={holdReasonChoice}
                onChange={(e) => setHoldReasonChoice(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus:outline-hidden focus:ring-1 focus:ring-ring"
              >
                {HOLD_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
                <option value="OTHER">Other (specify)</option>
              </select>
            </div>
            {holdReasonChoice === 'OTHER' ? (
              <div className="space-y-1.5">
                <Label htmlFor="hold-patient-custom-reason">Custom Reason *</Label>
                <Input
                  id="hold-patient-custom-reason"
                  placeholder="Enter reason (min 3 characters)"
                  value={holdCustomReason}
                  onChange={(e) => setHoldCustomReason(e.target.value)}
                  autoFocus
                />
                {holdCustomReason.trim().length > 0 && holdCustomReason.trim().length < 3 ? (
                  <p className="text-xs text-destructive">Reason must be at least 3 characters.</p>
                ) : null}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setHoldTarget(null)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                busy ||
                (holdReasonChoice === 'OTHER' && holdCustomReason.trim().length < 3)
              }
              onClick={() => {
                if (!holdTarget) return;
                const targetId = holdTarget.id;
                const reason =
                  holdReasonChoice === 'OTHER' ? holdCustomReason.trim() : holdReasonChoice;
                void run(() =>
                  api(`/clinic/queue/${targetId}/hold`, {
                    method: 'POST',
                    json: { reason },
                  }),
                ).then(() => {
                  setHoldTarget(null);
                  setHoldCustomReason('');
                });
              }}
            >
              Confirm Hold
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
