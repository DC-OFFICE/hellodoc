import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
        <select
          id={id}
          className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus:ring-1 focus:ring-ring focus:outline-hidden"
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            onChange(e.target.value === OTHER ? custom : e.target.value);
          }}
        >
          <option value="">Select a reason</option>
          {reasons.map((reason) => (
            <option key={reason} value={reason}>
              {reason}
            </option>
          ))}
          <option value={OTHER}>Other</option>
        </select>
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
