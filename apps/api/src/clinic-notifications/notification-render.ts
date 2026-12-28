export type TemplateVars = {
  queueDisplay?: string;
  sessionDate?: string;
  trackingUrl?: string;
  peopleAhead?: string;
  delayHint?: string;
  clinicName?: string;
  clinicContact?: string;
  cancellationReason?: string;
  invoiceNumber?: string;
  invoiceTotal?: string;
};

/**
 * Sent instead of the general cancellation template when the clinic cancels a whole session.
 * Plain characters only, so it fits in as few SMS segments as possible.
 */
export const SESSION_CANCELLED_BODY =
  'HelloDoc: Your appointment (Queue {{queueDisplay}}) on {{sessionDate}} at {{clinicName}} is cancelled. ' +
  'Reason: {{cancellationReason}}. To reschedule, contact {{clinicContact}}.';

const MAX_SMS_REASON_LENGTH = 160;

/** Cancellation reason as one short line without closing punctuation. */
export function formatSmsReason(reason: string): string {
  const text = reason.replace(/\s+/g, ' ').trim().replace(/[.!,;:\s]+$/, '');
  return text.length > MAX_SMS_REASON_LENGTH
    ? `${text.slice(0, MAX_SMS_REASON_LENGTH - 3).trimEnd()}...`
    : text;
}

export function renderTemplate(body: string, vars: TemplateVars): string {
  return body
    .replaceAll('{{queueDisplay}}', vars.queueDisplay ?? '')
    .replaceAll('{{sessionDate}}', vars.sessionDate ?? '')
    .replaceAll('{{trackingUrl}}', vars.trackingUrl ?? '')
    .replaceAll('{{peopleAhead}}', vars.peopleAhead ?? '')
    .replaceAll('{{delayHint}}', vars.delayHint ?? '')
    .replaceAll('{{clinicName}}', vars.clinicName ?? 'Clinic')
    .replaceAll('{{clinicContact}}', () => vars.clinicContact ?? 'the clinic')
    .replaceAll('{{invoiceNumber}}', () => vars.invoiceNumber ?? '')
    .replaceAll('{{invoiceTotal}}', () => vars.invoiceTotal ?? '')
    // Staff-entered text goes in last so placeholders inside it are never expanded.
    .replaceAll('{{cancellationReason}}', () => vars.cancellationReason ?? '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function formatQueueDisplay(n: number): string {
  return String(n).padStart(3, '0');
}

export function formatSessionDate(localDate: Date | string, startAt?: Date): string {
  const date =
    localDate instanceof Date
      ? localDate.toISOString().slice(0, 10)
      : String(localDate).slice(0, 10);
  if (!startAt) return date;
  const time = startAt.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Colombo',
  });
  return `${date} ${time}`;
}
