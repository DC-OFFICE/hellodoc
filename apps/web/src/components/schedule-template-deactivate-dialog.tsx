import { useState } from 'react';
import {
  CancellationReasonField,
  SESSION_CANCELLATION_REASONS,
} from '@/components/cancellation-reason-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ApiError } from '@/lib/api';

/** Confirms deactivation of a weekly schedule template and requires a reason. */
export function ScheduleTemplateDeactivateDialog({
  open,
  onOpenChange,
  templateLabel,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateLabel: string;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    onOpenChange(false);
    setReason('');
    setError(null);
  };

  const trimmed = reason.trim();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (busy) return;
        if (next) onOpenChange(true);
        else close();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Deactivate weekly schedule</DialogTitle>
          <DialogDescription>
            Deactivate {templateLabel}? Unbooked sessions will be cancelled; booked ones are kept for review.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <CancellationReasonField
            id="template-deactivate-reason"
            label="Reason for deactivation"
            reasons={SESSION_CANCELLATION_REASONS}
            onChange={(value) => {
              setReason(value);
              setError(null);
            }}
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer rounded-full border-white/80 bg-white/70 px-4 text-xs font-semibold backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
            disabled={busy}
            onClick={close}
          >
            Keep schedule
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-9 cursor-pointer rounded-full px-4 text-xs font-semibold"
            disabled={busy || trimmed.length < 3}
            onClick={async () => {
              if (trimmed.length < 3) {
                setError('Enter a reason for deactivation (at least 3 characters)');
                return;
              }
              setBusy(true);
              setError(null);
              try {
                await onConfirm(trimmed);
                close();
              } catch (err) {
                setError(err instanceof ApiError || err instanceof Error ? err.message : 'Deactivation failed');
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Deactivating…' : 'Deactivate'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
