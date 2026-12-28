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
import { notify } from '@/lib/notify';

export function SessionCancelDialog({
  open,
  onOpenChange,
  doctorName,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctorName: string;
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

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) {
          if (next) onOpenChange(true);
          else close();
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel consultation session</DialogTitle>
          <DialogDescription>
            Cancel {doctorName}&apos;s session? Appointments will be cancelled and patients notified by SMS.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <CancellationReasonField
            id="cancel-reason"
            reasons={SESSION_CANCELLATION_REASONS}
            onChange={setReason}
          />
          {error ? <p className="text-sm text-red-700">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer rounded-full border-white/80 bg-white/70 px-4 text-xs font-semibold backdrop-blur-sm dark:border-white/15 dark:bg-white/[0.06]"
            disabled={busy}
            onClick={close}
          >
            Keep session
          </Button>
          <Button
            type="button"
            variant="destructive"
            className="h-9 cursor-pointer rounded-full px-4 text-xs font-semibold"
            disabled={busy || reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm(reason.trim());
                close();
              } catch (err) {
                const message = err instanceof Error ? err.message : 'Cancellation failed';
                setError(message);
                // ApiError from parent api() already toasted.
                if (!(err instanceof ApiError)) notify.error(message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'Cancelling…' : 'Confirm cancellation'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
