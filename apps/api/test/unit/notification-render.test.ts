import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  formatQueueDisplay,
  formatSmsReason,
  renderTemplate,
  SESSION_CANCELLED_BODY,
} from '../../src/clinic-notifications/notification-render.js';

describe('notification template render', () => {
  it('substitutes queue and tracking placeholders', () => {
    const text = renderTemplate(
      'Queue {{queueDisplay}}. Track: {{trackingUrl}}.',
      { queueDisplay: formatQueueDisplay(18), sessionDate: '2026-11-20', trackingUrl: 'https://x/track/abc' },
    );
    assert.equal(text, 'Queue 018. Track: https://x/track/abc.');
  });

  it('includes the reason and rescheduling instructions when a session is cancelled', () => {
    const text = renderTemplate(SESSION_CANCELLED_BODY, {
      queueDisplay: '004',
      sessionDate: '2026-12-02 05:00 pm',
      clinicName: 'QA Dispensary',
      clinicContact: 'the clinic at 0112345678',
      cancellationReason: formatSmsReason('  Doctor   emergency. '),
    });
    assert.equal(
      text,
      'HelloDoc: Your appointment (Queue 004) on 2026-12-02 05:00 pm at QA Dispensary is cancelled. ' +
        'Reason: Doctor emergency. To reschedule, contact the clinic at 0112345678.',
    );
  });

  it('keeps staff-entered reasons literal and short', () => {
    const text = renderTemplate('Reason: {{cancellationReason}}. {{trackingUrl}}', {
      queueDisplay: '001',
      sessionDate: '2026-12-02',
      trackingUrl: 'URL',
      cancellationReason: "{{trackingUrl}} $& $'",
    });
    assert.equal(text, "Reason: {{trackingUrl}} $& $'. URL");
    assert.equal(formatSmsReason('x'.repeat(500)).length, 160);
  });
});
