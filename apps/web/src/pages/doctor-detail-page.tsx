import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  GraduationCap,
  Hash,
  Layers,
  Mail,
  PauseCircle,
  Pencil,
  Phone,
  Plus,
  Power,
  ShieldCheck,
  SlidersHorizontal,
  Stethoscope,
  UserRound,
  XCircle,
} from 'lucide-react';
import { TableActionButton } from '@/components/action-buttons';
import { ConfirmActionDialog } from '@/components/confirm-action-dialog';
import { DoctorAvatar } from '@/components/doctor-avatar';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { DoctorFormDialog } from '@/components/doctor-form-dialog';
import { DoctorUpcomingSessionsCard } from '@/components/doctor-upcoming-sessions-card';
import { HelloDocPatternOverlay } from '@/components/hellodoc-pattern-overlay';
import { ScheduleTemplateBulkUpdateDialog } from '@/components/schedule-template-bulk-update-dialog';
import { ScheduleTemplateDeactivateDialog } from '@/components/schedule-template-deactivate-dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { GLASS_ICON_CIRCLE, LIQUID_GLASS_CARD } from '@/features/dashboard/glass';
import { api, ApiError } from '@/lib/api';
import type { Doctor, ScheduleTemplate } from '@/lib/clinic-types';
import { WEEKDAYS } from '@/lib/clinic-types';
import { notify } from '@/lib/notify';

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/** Mirrors the API rule: every booked patient must fit within the session time. */
function validateSchedule(
  startTime: string,
  endTime: string,
  capacity: number,
  duration: number,
): string | null {
  if (!startTime || !endTime) return 'Enter both a start time and an end time';
  const sessionMinutes = timeToMinutes(endTime) - timeToMinutes(startTime);
  if (sessionMinutes <= 0) return 'End time must be after start time';
  if (!Number.isInteger(capacity) || capacity < 1) {
    return 'Capacity must be a whole number of at least 1';
  }
  if (capacity > 500) return 'Capacity cannot be more than 500';
  if (!Number.isInteger(duration) || duration < 1) {
    return 'Duration must be a whole number of at least 1 minute';
  }
  if (duration > 240) return 'Duration cannot be more than 240 minutes';
  if (duration > sessionMinutes) {
    return `Duration (${duration} min) cannot be longer than the session (${sessionMinutes} min)`;
  }
  if (capacity * duration > sessionMinutes) {
    const maxCapacity = Math.floor(sessionMinutes / duration);
    return (
      `${capacity} patients × ${duration} min = ${capacity * duration} min, but the session is only ` +
      `${sessionMinutes} min. Reduce capacity to ${maxCapacity} or less, shorten the duration, or extend the session time.`
    );
  }
  return null;
}

export function DoctorDetailPage() {
  const { id } = useParams();
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [templates, setTemplates] = useState<ScheduleTemplate[]>([]);
  const [sessionsRefreshKey, setSessionsRefreshKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3, 5]);
  const [startTime, setStartTime] = useState('17:00');
  const [endTime, setEndTime] = useState('21:00');
  const [capacity, setCapacity] = useState(25);
  const [duration, setDuration] = useState(10);
  const [horizonOption, setHorizonOption] = useState<'30' | '60' | '90' | 'custom'>('90');
  const [customHorizonDays, setCustomHorizonDays] = useState(90);
  const [saving, setSaving] = useState(false);
  const [deactivatingTemplate, setDeactivatingTemplate] = useState<ScheduleTemplate | null>(null);
  const [bulkUpdatingTemplate, setBulkUpdatingTemplate] = useState<ScheduleTemplate | null>(null);
  const [activatingTemplate, setActivatingTemplate] = useState<ScheduleTemplate | null>(null);
  const [activatingBusy, setActivatingBusy] = useState(false);
  const [extendingTemplate, setExtendingTemplate] = useState<ScheduleTemplate | null>(null);
  const [extendingBusy, setExtendingBusy] = useState(false);
  const [confirmSigningAction, setConfirmSigningAction] = useState<'VERIFIED' | 'SUSPENDED' | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const load = async () => {
    if (!id) return;
    setError(null);
    try {
      const [d, t] = await Promise.all([
        api<Doctor>(`/clinic/doctors/${id}`),
        api<ScheduleTemplate[]>(`/clinic/doctors/${id}/schedule-templates`),
      ]);
      setDoctor(d);
      setTemplates(t);
      setSessionsRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load doctor');
    }
  };

  useEffect(() => {
    void load();
  }, [id]);

  const reviewCredentials = async (status: 'VERIFIED' | 'SUSPENDED') => {
    if (!doctor) return;
    setReviewing(true);
    setReviewError(null);
    try {
      await api(`/clinic/doctors/${doctor.id}/credential-review`, {
        method: 'POST',
        json: { status },
      });
      await load();
    } catch (err) {
      setReviewError(err instanceof ApiError ? err.message : 'Could not update signing status');
    } finally {
      setReviewing(false);
    }
  };

  const horizonDays = horizonOption === 'custom' ? customHorizonDays : Number(horizonOption);
  const horizonValid = Number.isInteger(horizonDays) && horizonDays >= 1 && horizonDays <= 365;

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!doctor) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="space-y-4">
      {/* Doctor Profile Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3.5 sm:items-center">
          <DoctorAvatar
            doctorId={doctor.id}
            displayName={doctor.displayName}
            status={doctor.status}
            size="xl"
          />
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {doctor.displayName}
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">
              {[doctor.specialization, doctor.qualifications].filter(Boolean).join(' · ') || doctor.fullName}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge
                tone={doctor.status === 'ACTIVE' ? 'active' : 'suspended'}
                className="gap-1 rounded-full px-2.5 py-0.5 font-medium"
              >
                {doctor.status === 'ACTIVE' ? (
                  <CheckCircle2 className="size-3" />
                ) : (
                  <XCircle className="size-3" />
                )}
                {doctor.status === 'ACTIVE' ? 'Active' : 'Inactive'}
              </Badge>
              <Badge
                tone={
                  doctor.credentialReviewStatus === 'VERIFIED'
                    ? 'active'
                    : doctor.credentialReviewStatus === 'SUSPENDED'
                      ? 'suspended'
                      : 'pending'
                }
                className="gap-1 rounded-full px-2.5 py-0.5 font-medium"
              >
                <ShieldCheck className="size-3" />
                {doctor.credentialReviewStatus === 'VERIFIED'
                  ? 'Verified to sign'
                  : doctor.credentialReviewStatus === 'SUSPENDED'
                    ? 'Signing suspended'
                    : 'Pending verification'}
              </Badge>
              {doctor.credentialReviewStatus === 'VERIFIED' ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={reviewing}
                  onClick={() => setConfirmSigningAction('SUSPENDED')}
                  className="h-7 cursor-pointer gap-1.5 rounded-full border-white/80 bg-white/70 px-3 text-xs backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
                >
                  <PauseCircle className="size-3.5" />
                  Suspend signing
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  disabled={reviewing}
                  onClick={() => setConfirmSigningAction('VERIFIED')}
                  className="h-7 cursor-pointer gap-1.5 rounded-full bg-[#2563EB] px-3 text-xs text-white hover:bg-[#1D4ED8]"
                >
                  <Check className="size-3.5" />
                  Verify for signing
                </Button>
              )}
            </div>
            {reviewError ? <p className="mt-2 text-sm text-destructive">{reviewError}</p> : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 cursor-pointer gap-1.5 rounded-full border-white/80 bg-white/70 px-4 text-xs font-semibold backdrop-blur-sm hover:bg-white dark:border-white/15 dark:bg-white/[0.06]"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="size-3.5" />
            Edit Profile
          </Button>
          <Link to={`/sessions?create=1&doctorId=${doctor.id}`}>
            <Button
              type="button"
              size="sm"
              className="h-9 cursor-pointer gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8]"
            >
              <Plus className="size-4" />
              Create Session
            </Button>
          </Link>
        </div>
      </div>

      {/* Profile Summary + Upcoming Sessions */}
      <div className="grid items-stretch gap-4 lg:grid-cols-12">
        <Card className={cn(LIQUID_GLASS_CARD, 'relative h-full overflow-hidden lg:col-span-5')}>
          <HelloDocPatternOverlay />
          <CardHeader className="relative z-10 pb-3">
            <div className="flex items-center gap-3">
              <div className={GLASS_ICON_CIRCLE}>
                <UserRound className="size-4 text-[#2563EB] dark:text-sky-400" />
              </div>
              <h2 className="text-base font-semibold text-foreground">Profile</h2>
            </div>
          </CardHeader>
          <CardContent className="relative z-10 space-y-3 text-sm">
            {[
              { icon: Hash, label: 'Registration', value: doctor.registrationNumber ?? '—', mono: true },
              { icon: Stethoscope, label: 'Specialization', value: doctor.specialization ?? '—' },
              { icon: GraduationCap, label: 'Qualifications', value: doctor.qualifications ?? '—' },
              { icon: Phone, label: 'Phone', value: doctor.contactNumber ?? '—', mono: true },
              { icon: Mail, label: 'Email', value: doctor.email ?? '—' },
            ].map(({ icon: Icon, label, value, mono }) => (
              <div key={label} className="grid grid-cols-[110px_1fr] items-center gap-2">
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Icon className="size-3.5 shrink-0" />
                  {label}
                </span>
                <span
                  className={cn(
                    'truncate font-medium text-foreground',
                    mono && 'font-mono text-xs',
                  )}
                  title={value}
                >
                  {value}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="h-full lg:col-span-7">
          <DoctorUpcomingSessionsCard doctorId={doctor.id} refreshKey={sessionsRefreshKey} />
        </div>
      </div>

      {/* Manage Weekly Schedule */}
      <Card className={LIQUID_GLASS_CARD}>
        <CardHeader className="pb-4">
          <div className="flex items-center gap-3">
            <div className={GLASS_ICON_CIRCLE}>
              <CalendarDays className="size-4 text-[#2563EB] dark:text-sky-400" />
            </div>
            <h2 className="text-base font-semibold text-foreground">Manage weekly schedule</h2>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((day) => {
              const checked = selectedDays.includes(day.value);
              return (
                <label
                  key={day.value}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs transition-all select-none',
                    checked
                      ? 'border-[#2563EB]/40 bg-[#2563EB]/12 font-semibold text-[#2563EB] dark:border-sky-400/40 dark:bg-sky-400/15 dark:text-sky-300'
                      : 'border-white/80 bg-white/60 text-muted-foreground hover:bg-white hover:text-foreground dark:border-white/12 dark:bg-white/[0.05]',
                  )}
                >
                  <input
                    type="checkbox"
                    className="accent-[#2563EB] size-3.5 cursor-pointer"
                    checked={checked}
                    onChange={(e) => {
                      setSelectedDays((prev) =>
                        e.target.checked
                          ? [...prev, day.value]
                          : prev.filter((v) => v !== day.value),
                      );
                    }}
                  />
                  {day.label}
                </label>
              );
            })}
          </div>

          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1.5">
              <Label>Start</Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-9 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
              />
            </div>
            <div className="space-y-1.5">
              <Label>End</Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-9 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Capacity</Label>
              <Input
                type="number"
                min={1}
                max={500}
                step={1}
                value={capacity}
                onChange={(e) => setCapacity(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                className="h-9 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Duration (min)</Label>
              <Input
                type="number"
                min={1}
                max={240}
                step={1}
                value={duration}
                onChange={(e) => setDuration(e.target.value === '' ? Number.NaN : Number(e.target.value))}
                className="h-9 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="schedule-horizon">Generate sessions for</Label>
              <Select
                value={horizonOption}
                onValueChange={(val) => setHorizonOption(val as typeof horizonOption)}
              >
                <SelectTrigger
                  id="schedule-horizon"
                  className="h-9 w-full rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="rounded-2xl border-white/80 bg-white/90 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90">
                  <SelectItem value="30" className="rounded-xl">30 days</SelectItem>
                  <SelectItem value="60" className="rounded-xl">60 days</SelectItem>
                  <SelectItem value="90" className="rounded-xl">90 days</SelectItem>
                  <SelectItem value="custom" className="rounded-xl">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {horizonOption === 'custom' ? (
              <div className="space-y-1.5">
                <Label htmlFor="schedule-horizon-days">Number of days (1–365)</Label>
                <Input
                  id="schedule-horizon-days"
                  type="number"
                  min={1}
                  max={365}
                  step={1}
                  value={Number.isNaN(customHorizonDays) ? '' : customHorizonDays}
                  onChange={(e) =>
                    setCustomHorizonDays(e.target.value === '' ? Number.NaN : Number(e.target.value))
                  }
                  className="h-9 rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
                />
              </div>
            ) : null}
            <div className={horizonOption === 'custom' ? 'sm:col-span-2 lg:col-span-6' : 'sm:col-span-2 lg:col-span-1'}>
              <Button
                type="button"
                className="h-9 w-full cursor-pointer gap-1.5 rounded-full bg-[#2563EB] px-4 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8]"
                disabled={saving || selectedDays.length === 0 || doctor.status !== 'ACTIVE'}
                onClick={async () => {
                  const validationError = horizonValid
                    ? validateSchedule(startTime, endTime, capacity, duration)
                    : 'Generation period must be a whole number of days between 1 and 365';
                  setScheduleError(validationError);
                  if (validationError) return;
                  setSaving(true);
                  try {
                    const today = new Date().toISOString().slice(0, 10);
                    const result = await api<{
                      templates: ScheduleTemplate[];
                      materialize: { created: number; skippedExisting: number; skippedConflicts: number };
                    }>(`/clinic/doctors/${doctor.id}/schedule-templates`, {
                      method: 'POST',
                      json: {
                        slots: selectedDays.map((weekday) => ({
                          weekday,
                          localStartTime: startTime,
                          localEndTime: endTime,
                        })),
                        effectiveFrom: today,
                        defaultCapacity: capacity,
                        expectedDurationMinutes: duration,
                        timezone: 'Asia/Colombo',
                        materialize: true,
                        horizonDays,
                      },
                    });
                    notify.success(
                      `Saved ${result.templates.length} template(s). Generated ${result.materialize?.created ?? 0} sessions` +
                      ` (${result.materialize?.skippedExisting ?? 0} existing, ${result.materialize?.skippedConflicts ?? 0} conflicts).`,
                    );
                    await load();
                  } catch (err) {
                    setScheduleError(err instanceof ApiError ? err.message : 'Failed to save schedule');
                  } finally {
                    setSaving(false);
                  }
                }}
              >
                <CalendarPlus className="size-4 shrink-0" />
                <span className="truncate">
                  {saving
                    ? 'Saving…'
                    : `Save & generate ${horizonValid ? horizonDays : '…'}d`}
                </span>
              </Button>
            </div>
          </div>

          {scheduleError ? <p className="text-sm text-destructive">{scheduleError}</p> : null}

          {templates.length > 0 ? (
            <div className="space-y-3 border-t border-white/50 pt-4 dark:border-white/10">
              <div className="flex items-center gap-2">
                <Layers className="size-4 text-[#2563EB] dark:text-sky-400" />
                <h3 className="text-sm font-semibold text-foreground">Current templates</h3>
              </div>
              <div className="overflow-hidden rounded-2xl border border-white/65 bg-white/40 backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.03]">
              <Table>
                <TableHeader>
                  <TableRow className="border-white/50 bg-white/40 hover:bg-white/40 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.03]">
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Weekday
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Time
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Capacity
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Per Patient
                    </TableHead>
                    <TableHead className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Status
                    </TableHead>
                    <TableHead className="text-right text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.map((t) => (
                    <TableRow
                      key={t.id}
                      className="border-white/50 transition-colors hover:bg-white/55 dark:border-white/10 dark:hover:bg-white/[0.05]"
                    >
                      <TableCell className="font-medium">
                        {WEEKDAYS.find((d) => d.value === t.weekday)?.label}
                      </TableCell>
                      <TableCell>
                        {t.localStartTime}–{t.localEndTime}
                      </TableCell>
                      <TableCell>{t.defaultCapacity}</TableCell>
                      <TableCell>{t.expectedDurationMinutes} min</TableCell>
                      <TableCell>
                        <Badge
                          tone={t.isActive ? 'active' : 'suspended'}
                          className="gap-1 rounded-full px-2.5 py-0.5 font-medium"
                        >
                          {t.isActive ? (
                            <CheckCircle2 className="size-3" />
                          ) : (
                            <XCircle className="size-3" />
                          )}
                          {t.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        {t.isActive ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <TableActionButton
                              label="Extend upcoming sessions"
                              className="rounded-full"
                              onClick={() => {
                                setScheduleError(null);
                                setExtendingTemplate(t);
                              }}
                            >
                              <CalendarPlus className="size-3.5" />
                            </TableActionButton>
                            <TableActionButton
                              label="Bulk update sessions"
                              className="rounded-full"
                              onClick={() => {
                                setScheduleError(null);
                                setBulkUpdatingTemplate(t);
                              }}
                            >
                              <SlidersHorizontal className="size-3.5" />
                            </TableActionButton>
                            <TableActionButton
                              label="Deactivate schedule"
                              tone="destructive"
                              className="rounded-full"
                              onClick={() => {
                                setScheduleError(null);
                                setDeactivatingTemplate(t);
                              }}
                            >
                              <Power className="size-3.5" />
                            </TableActionButton>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <TableActionButton
                              label="Activate schedule"
                              tone="success"
                              className="rounded-full"
                              disabled={doctor.status !== 'ACTIVE'}
                              onClick={() => {
                                setScheduleError(null);
                                setActivatingTemplate(t);
                              }}
                            >
                              <Power className="size-3.5" />
                            </TableActionButton>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ScheduleTemplateBulkUpdateDialog
        template={bulkUpdatingTemplate}
        onOpenChange={(open) => {
          if (!open) setBulkUpdatingTemplate(null);
        }}
        templateLabel={
          bulkUpdatingTemplate
            ? `${WEEKDAYS.find((d) => d.value === bulkUpdatingTemplate.weekday)?.label ?? ''} ${bulkUpdatingTemplate.localStartTime}–${bulkUpdatingTemplate.localEndTime}`
            : ''
        }
        onConfirm={async (newCapacity, newDuration) => {
          if (!bulkUpdatingTemplate) return;
          const result = await api<{
            updatedSessions: number;
            skipped: Array<{ date: string; reason: string }>;
          }>(`/clinic/schedule-templates/${bulkUpdatingTemplate.id}/bulk-update`, {
            method: 'POST',
            json: { capacity: newCapacity, expectedDurationMinutes: newDuration },
          });
          const skipped = result.skipped ?? [];
          notify.success(
            `Updated ${result.updatedSessions} upcoming session(s) to capacity ${newCapacity} and ${newDuration} min.` +
            (skipped.length
              ? ` ${skipped.length} session(s) were left unchanged: ${skipped.map((x) => `${x.date} (${x.reason})`).join('; ')}.`
              : ''),
          );
          await load();
        }}
      />

      <ScheduleTemplateDeactivateDialog
        open={deactivatingTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setDeactivatingTemplate(null);
        }}
        templateLabel={
          deactivatingTemplate
            ? `${WEEKDAYS.find((d) => d.value === deactivatingTemplate.weekday)?.label ?? ''} ${deactivatingTemplate.localStartTime}–${deactivatingTemplate.localEndTime}`
            : ''
        }
        onConfirm={async (reason) => {
          if (!deactivatingTemplate) return;
          const result = await api<{
            cancelledSessions: number;
            keptSessionsWithBookings: string[];
          }>(`/clinic/schedule-templates/${deactivatingTemplate.id}/deactivate`, {
            method: 'POST',
            json: { reason },
          });
          const kept = result.keptSessionsWithBookings ?? [];
          notify.success(
            `Template deactivated. Cancelled ${result.cancelledSessions ?? 0} upcoming session(s).` +
            (kept.length
              ? ` ${kept.length} session(s) with existing bookings were kept (${kept.join(', ')}). Review them in Sessions.`
              : ''),
          );
          await load();
        }}
      />
      <ConfirmActionDialog
        open={confirmSigningAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmSigningAction(null);
        }}
        title={
          confirmSigningAction === 'SUSPENDED'
            ? `Suspend signing for ${doctor.displayName}?`
            : `Verify ${doctor.displayName} for signing?`
        }
        description={
          confirmSigningAction === 'SUSPENDED'
            ? 'This doctor will no longer be able to sign clinical notes or prescriptions until re-verified.'
            : 'This doctor will be authorized to sign clinical notes and prescriptions.'
        }
        confirmLabel={confirmSigningAction === 'SUSPENDED' ? 'Suspend signing' : 'Verify for signing'}
        tone={confirmSigningAction === 'SUSPENDED' ? 'destructive' : 'default'}
        busy={reviewing}
        onConfirm={async () => {
          if (!confirmSigningAction) return;
          await reviewCredentials(confirmSigningAction);
          setConfirmSigningAction(null);
        }}
      />

      <ConfirmActionDialog
        open={activatingTemplate !== null}
        onOpenChange={(open) => {
          if (!open) setActivatingTemplate(null);
        }}
        title="Activate weekly schedule?"
        description={
          activatingTemplate
            ? `Activate the ${WEEKDAYS.find((d) => d.value === activatingTemplate.weekday)?.label ?? ''} (${activatingTemplate.localStartTime}–${activatingTemplate.localEndTime}) schedule and generate upcoming sessions?`
            : ''
        }
        confirmLabel="Activate"
        busy={activatingBusy}
        onConfirm={async () => {
          if (!activatingTemplate) return;
          setActivatingBusy(true);
          try {
            const result = await api<{
              materialize: { created: number; skippedConflicts: number };
            }>(`/clinic/schedule-templates/${activatingTemplate.id}/activate`, {
              method: 'POST',
              json: {},
            });
            notify.success(
              `Template activated. Generated ${result.materialize?.created ?? 0} session(s)` +
              (result.materialize?.skippedConflicts
                ? ` (${result.materialize.skippedConflicts} skipped because they overlap existing sessions).`
                : '.'),
            );
            setActivatingTemplate(null);
            await load();
          } catch (err) {
            setScheduleError(err instanceof ApiError ? err.message : 'Failed to activate template');
          } finally {
            setActivatingBusy(false);
          }
        }}
      />
      <ConfirmActionDialog
        open={extendingTemplate !== null}
        onOpenChange={(open) => {
          if (!open && !extendingBusy) setExtendingTemplate(null);
        }}
        title="Extend upcoming sessions?"
        description={
          extendingTemplate
            ? `Generate upcoming sessions for ${WEEKDAYS.find((d) => d.value === extendingTemplate.weekday)?.label ?? ''} (${extendingTemplate.localStartTime}–${extendingTemplate.localEndTime}) for the next 90 days.`
            : 'Generate upcoming sessions for this schedule.'
        }
        confirmLabel="Extend sessions"
        busy={extendingBusy}
        onConfirm={async () => {
          if (!extendingTemplate) return;
          setExtendingBusy(true);
          setScheduleError(null);
          try {
            const result = await api<{
              created: number;
              skippedConflicts: number;
              generatedThrough: string | null;
            }>(`/clinic/schedule-templates/${extendingTemplate.id}/materialize`, {
              method: 'POST',
              json: { horizonDays: 90 },
            });
            const through = result.generatedThrough
              ? ` Sessions now run until ${result.generatedThrough}.`
              : '';
            const conflicts = result.skippedConflicts
              ? ` ${result.skippedConflicts} date(s) skipped due to overlap.`
              : '';
            notify.success(
              result.created > 0
                ? `Extended sessions: created ${result.created} new session(s).${through}${conflicts}`
                : `No new sessions created (already generated up to 365 days).${through}${conflicts}`,
            );
            setExtendingTemplate(null);
            await load();
          } catch (err) {
            setScheduleError(err instanceof ApiError ? err.message : 'Failed to extend sessions');
          } finally {
            setExtendingBusy(false);
          }
        }}
      />
      <DoctorFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        doctorId={doctor.id}
        onSaved={() => void load()}
      />
    </div>
  );
}
