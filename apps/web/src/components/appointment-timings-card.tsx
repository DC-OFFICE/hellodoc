import { Check, Clock, Layers, Stethoscope } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { Appointment } from '@/lib/clinic-types';
import { cn } from '@/lib/utils';
import { formatClinicDateTime, formatClinicTime, minutesBetween } from '@/lib/visit-timings';

/** Actual recorded times for one appointment: check-in, call, consultation start and end. */
export function AppointmentTimingsCard({ appointment }: { appointment: Appointment }) {
  const tz = appointment.timezone ?? undefined;

  const steps = [
    {
      key: 'checkedIn',
      label: 'Checked in',
      iso: appointment.checkedInAt,
      formatted: formatClinicDateTime(appointment.checkedInAt, tz),
    },
    {
      key: 'called',
      label: 'Called',
      iso: appointment.calledAt,
      formatted: formatClinicDateTime(appointment.calledAt, tz),
    },
    {
      key: 'started',
      label: 'Consultation started',
      iso: appointment.consultationStartedAt,
      formatted: formatClinicDateTime(appointment.consultationStartedAt, tz),
    },
    {
      key: 'ended',
      label: 'Consultation ended',
      iso: appointment.consultationEndedAt,
      formatted: formatClinicDateTime(appointment.consultationEndedAt, tz),
    },
  ];

  // First unrecorded step after at least one recorded step gets the "active/next" clock indicator.
  const firstPendingIdx = steps.findIndex((s) => !s.iso);
  const hasAnyRecorded = steps.some((s) => Boolean(s.iso));

  const waitingTime = minutesBetween(appointment.checkedInAt, appointment.consultationStartedAt);
  const consultationDuration = minutesBetween(
    appointment.consultationStartedAt,
    appointment.consultationEndedAt,
  );

  const checkInTime = formatClinicTime(appointment.checkedInAt, tz);
  const startTime = formatClinicTime(appointment.consultationStartedAt, tz);
  const endTime = formatClinicTime(appointment.consultationEndedAt, tz);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/35 px-5 py-3.5">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-primary" />
          <h2 className="text-sm font-semibold">Queue Timeline</h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Recorded automatically from the queue · {appointment.timezone ?? 'Asia/Colombo'}
        </p>
      </CardHeader>

      <CardContent className="p-0">
        {/* Stepper timeline */}
        <div className="px-5 py-6 sm:px-6">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-4 md:gap-0">
            {steps.map((step, idx) => {
              const isDone = Boolean(step.iso);
              const isNext = hasAnyRecorded && idx === firstPendingIdx;
              const isLast = idx === steps.length - 1;
              const nextIsDone = !isLast && Boolean(steps[idx + 1]?.iso);

              return (
                <div
                  key={step.key}
                  className="relative flex items-start gap-3 md:flex-col md:items-center md:text-center"
                >
                  {/* Connector line on desktop (between circles) */}
                  {!isLast ? (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'hidden md:block absolute top-4 left-[calc(50%+18px)] right-[calc(-50%+18px)] h-0.5',
                        isDone && nextIsDone
                          ? 'bg-success'
                          : isDone && idx + 1 === firstPendingIdx
                            ? 'bg-primary/40'
                            : 'border-t-2 border-dashed border-border',
                      )}
                    />
                  ) : null}

                  {/* Step node */}
                  <div
                    className={cn(
                      'relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border transition-colors',
                      isDone
                        ? 'border-success bg-success text-success-foreground'
                        : isNext
                            ? 'border-primary/60 bg-background text-primary ring-4 ring-primary/10'
                            : 'border-border bg-muted/50 text-muted-foreground',
                    )}
                  >
                    {isDone ? (
                      <Check className="size-4 stroke-[2.5]" />
                    ) : isNext ? (
                      <Clock className="size-4" />
                    ) : (
                      <span className="size-2 rounded-full bg-muted-foreground/30" />
                    )}
                  </div>

                  {/* Labels */}
                  <div className="min-w-0 md:mt-3 md:px-2">
                    <p
                      className={cn(
                        'text-sm font-medium',
                        isDone || isNext ? 'text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {step.label}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{step.formatted}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom summary strip: Waiting Time & Consultation Duration */}
        <div className="grid divide-y divide-border/60 border-t border-border/60 bg-muted/20 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Clock className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">
                Waiting Time (check-in → start)
              </p>
              <p className="text-xl font-semibold tracking-tight text-foreground">{waitingTime}</p>
              <p className="text-xs text-muted-foreground">
                {appointment.checkedInAt && appointment.consultationStartedAt
                  ? `From check-in (${checkInTime}) to start (${startTime})`
                  : 'From check-in to consultation start'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 px-5 py-4 sm:px-6">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Stethoscope className="size-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">Consultation Duration</p>
              <p className="text-xl font-semibold tracking-tight text-foreground">
                {consultationDuration}
              </p>
              <p className="text-xs text-muted-foreground">
                {appointment.consultationStartedAt && appointment.consultationEndedAt
                  ? `From start (${startTime}) to end (${endTime})`
                  : 'From consultation start to end'}
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
