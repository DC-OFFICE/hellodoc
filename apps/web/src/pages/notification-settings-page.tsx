import { type ReactNode, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, CheckCircle2, Loader2, MessageSquare, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, ApiError } from '@/lib/api';
import { notify } from '@/lib/notify';
import { cn } from '@/lib/utils';

type Settings = {
  enabled: boolean;
  bookingConfirmationEnabled: boolean;
  cancellationEnabled: boolean;
  rescheduleEnabled: boolean;
  approachingTurnEnabled: boolean;
  delayAlertEnabled: boolean;
  invoiceCompletedEnabled: boolean;
  approachingThreshold: number;
  approvedSenderId: string | null;
  language: string;
};

function SettingSwitchRow({
  id,
  title,
  description,
  checked,
  onCheckedChange,
  children,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <div className="py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-0.5">
          <Label htmlFor={id} className="cursor-pointer text-sm font-medium text-foreground">
            {title}
          </Label>
          <p className="text-xs text-muted-foreground">{description}</p>
        </div>
        <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} className="mt-0.5" />
      </div>
      {children}
    </div>
  );
}

export function NotificationSettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [savedSettings, setSavedSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const data = await api<Settings>('/clinic/notification-settings');
        setSettings(data);
        setSavedSettings(data);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load settings');
      }
    })();
  }, []);

  if (error && !settings) {
    return <p className="text-sm text-destructive">{error}</p>;
  }
  if (!settings || !savedSettings) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          <Skeleton className="h-96 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const isDirty =
    settings.enabled !== savedSettings.enabled ||
    settings.bookingConfirmationEnabled !== savedSettings.bookingConfirmationEnabled ||
    settings.cancellationEnabled !== savedSettings.cancellationEnabled ||
    settings.rescheduleEnabled !== savedSettings.rescheduleEnabled ||
    settings.approachingTurnEnabled !== savedSettings.approachingTurnEnabled ||
    settings.delayAlertEnabled !== savedSettings.delayAlertEnabled ||
    settings.invoiceCompletedEnabled !== savedSettings.invoiceCompletedEnabled ||
    settings.approachingThreshold !== savedSettings.approachingThreshold;

  const activeEventsCount = [
    settings.bookingConfirmationEnabled,
    settings.cancellationEnabled,
    settings.rescheduleEnabled,
    settings.approachingTurnEnabled,
    settings.delayAlertEnabled,
    settings.invoiceCompletedEnabled,
  ].filter(Boolean).length;

  const setField = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSettings((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await api<Settings>('/clinic/notification-settings', {
        method: 'PATCH',
        json: {
          enabled: settings.enabled,
          bookingConfirmationEnabled: settings.bookingConfirmationEnabled,
          cancellationEnabled: settings.cancellationEnabled,
          rescheduleEnabled: settings.rescheduleEnabled,
          approachingTurnEnabled: settings.approachingTurnEnabled,
          delayAlertEnabled: settings.delayAlertEnabled,
          invoiceCompletedEnabled: settings.invoiceCompletedEnabled,
          approachingThreshold: settings.approachingThreshold,
        },
      });
      setSettings(updated);
      setSavedSettings(updated);
      notify.success('Settings saved');
    } catch (err) {
      const message = notify.error(err, 'Save failed');
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl md:text-3xl">
            <MessageSquare className="size-6 text-primary" />
            SMS notifications
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control which appointment events send SMS. Gateway credentials are managed by the platform.
          </p>
        </div>
        {isDirty ? (
          <Badge tone="pending">Unsaved changes</Badge>
        ) : (
          <Badge tone={settings.enabled ? 'active' : 'suspended'}>
            {settings.enabled ? 'SMS Active' : 'SMS Paused'}
          </Badge>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Appointment events</CardTitle>
            <CardDescription>
              Choose which appointment lifecycle events trigger an SMS to the patient.
            </CardDescription>
          </CardHeader>
          <CardContent
            className={cn(
              'divide-y divide-border/60 pt-0 transition-opacity',
              !settings.enabled && 'opacity-60',
            )}
          >
            <SettingSwitchRow
              id="booking-confirmation"
              title="Booking confirmation"
              description="Send an SMS when a new appointment is booked."
              checked={settings.bookingConfirmationEnabled}
              onCheckedChange={(checked) => setField('bookingConfirmationEnabled', checked)}
            />
            <SettingSwitchRow
              id="cancellation"
              title="Cancellation"
              description="Notify the patient when an appointment is cancelled."
              checked={settings.cancellationEnabled}
              onCheckedChange={(checked) => setField('cancellationEnabled', checked)}
            />
            <SettingSwitchRow
              id="reschedule"
              title="Reschedule"
              description="Send updated time and token details when rescheduled."
              checked={settings.rescheduleEnabled}
              onCheckedChange={(checked) => setField('rescheduleEnabled', checked)}
            />
            <SettingSwitchRow
              id="approaching-turn"
              title="Approaching-turn alerts"
              description="Alert the patient when their turn in the queue is coming up."
              checked={settings.approachingTurnEnabled}
              onCheckedChange={(checked) => setField('approachingTurnEnabled', checked)}
            >
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/60 bg-muted/30 px-3.5 py-2.5">
                <div className="space-y-0.5">
                  <Label htmlFor="threshold" className="text-xs font-medium text-foreground">
                    Approaching threshold (patients ahead)
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Trigger alert when this many patients remain ahead (1–20).
                  </p>
                </div>
                <Input
                  id="threshold"
                  type="number"
                  min={1}
                  max={20}
                  value={settings.approachingThreshold}
                  onChange={(e) => setField('approachingThreshold', Number(e.target.value))}
                  className="h-8 w-24 bg-background text-center font-medium"
                />
              </div>
            </SettingSwitchRow>
            <SettingSwitchRow
              id="delay-alerts"
              title="Session delay alerts"
              description="Notify waiting patients if the doctor's session is delayed."
              checked={settings.delayAlertEnabled}
              onCheckedChange={(checked) => setField('delayAlertEnabled', checked)}
            />
            <SettingSwitchRow
              id="invoice-completed"
              title="Invoice completed"
              description="Send an SMS when a patient invoice is paid in full (skipped for walk-in customers)."
              checked={settings.invoiceCompletedEnabled}
              onCheckedChange={(checked) => setField('invoiceCompletedEnabled', checked)}
            />
          </CardContent>

          <Separator />

          <CardFooter className="flex flex-wrap items-center justify-between gap-3 bg-muted/20 py-3.5">
            <div className="text-xs">
              {error ? (
                <p className="font-medium text-destructive">{error}</p>
              ) : isDirty ? (
                <span className="inline-flex items-center gap-2 font-medium text-amber-600 dark:text-amber-400">
                  <span className="size-2 rounded-full bg-amber-500" />
                  You have unsaved changes
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  All changes saved
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {isDirty ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setSettings(savedSettings);
                    setError(null);
                  }}
                >
                  Discard
                </Button>
              ) : null}
              <Button type="button" disabled={busy || !isDirty} onClick={handleSave}>
                {busy ? (
                  <>
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  'Save settings'
                )}
              </Button>
            </div>
          </CardFooter>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle>Delivery</CardTitle>
              <CardDescription>Master switch and platform-managed sender identity.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <SettingSwitchRow
                id="sms-enabled"
                title="SMS notifications enabled"
                description="Master toggle for all automated patient SMS notifications."
                checked={settings.enabled}
                onCheckedChange={(checked) => setField('enabled', checked)}
              />
              <Separator />
              <div className="space-y-2">
                <Label htmlFor="sender-id" className="flex items-center gap-1.5 text-sm font-medium">
                  <ShieldCheck className="size-3.5 text-muted-foreground" />
                  Approved sender ID
                </Label>
                <Input
                  id="sender-id"
                  value={settings.approvedSenderId ?? 'Platform managed'}
                  disabled
                  className="bg-muted/50"
                />
                <p className="text-xs text-muted-foreground">
                  Provisioned and verified by the platform gateway.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div className="space-y-1">
                <CardTitle className="flex items-center gap-2">
                  <BellRing className="size-4 text-primary" />
                  Delivery overview
                </CardTitle>
                <CardDescription>Current clinic SMS configuration summary.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to="/notifications" className="gap-1.5">
                  SMS History
                  <ArrowRight className="size-3.5" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="space-y-2.5 pt-0 text-sm">
              <div className="flex items-center justify-between border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">Gateway status</span>
                <span className="font-medium text-foreground">
                  {settings.enabled ? 'Enabled' : 'Paused'}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-border/60 py-1.5">
                <span className="text-muted-foreground">Active event triggers</span>
                <span className="font-medium text-foreground">{activeEventsCount} of 6</span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-muted-foreground">Queue alert threshold</span>
                <span className="font-medium text-foreground">
                  {settings.approachingThreshold} patient{settings.approachingThreshold === 1 ? '' : 's'} ahead
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
