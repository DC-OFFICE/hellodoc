import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export const SESSION_CANCELLATION_REASONS = ['Doctor emergency', 'Insufficient bookings', 'Schedule change'];
export const APPOINTMENT_CANCELLATION_REASONS = [...SESSION_CANCELLATION_REASONS, 'Patient request'];

const OTHER = 'OTHER';

/**
 * Cancellation reason dropdown. "Other" shows a text field for a custom reason.
 * Reports the final reason text, or an empty string while nothing valid is chosen.
 */
export function CancellationReasonField({
  id,
  reasons,
  onChange,
  label = 'Cancellation reason',
}: {
  id: string;
  reasons: string[];
  onChange: (reason: string) => void;
  label?: string;
}) {
  const [selected, setSelected] = useState('');
  const [custom, setCustom] = useState('');

  return (
    <div className="space-y-3">
      <div>
        <Label htmlFor={id}>
          {label} <span className="text-destructive">*</span>
        </Label>
        <Select
          value={selected || undefined}
          onValueChange={(val) => {
            setSelected(val);
            onChange(val === OTHER ? custom : val);
          }}
        >
          <SelectTrigger
            id={id}
            className="h-9 w-full rounded-full border-white/80 bg-white/70 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
          >
            <SelectValue placeholder="Select a reason" />
          </SelectTrigger>
          <SelectContent className="rounded-2xl border-white/80 bg-white/90 shadow-xl backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/90">
            {reasons.map((reason) => (
              <SelectItem key={reason} value={reason} className="rounded-xl">
                {reason}
              </SelectItem>
            ))}
            <SelectItem value={OTHER} className="rounded-xl">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {selected === OTHER ? (
        <div>
          <Label htmlFor={`${id}-other`}>
            Other reason <span className="text-destructive">*</span>
          </Label>
          <Input
            id={`${id}-other`}
            autoFocus
            value={custom}
            maxLength={160}
            className="h-9 rounded-full border-white/80 bg-white/70 px-3.5 shadow-2xs backdrop-blur-sm dark:border-white/15 dark:bg-slate-900/55"
            onChange={(e) => {
              setCustom(e.target.value);
              onChange(e.target.value);
            }}
            placeholder="At least 3 characters"
          />
        </div>
      ) : null}
    </div>
  );
}
