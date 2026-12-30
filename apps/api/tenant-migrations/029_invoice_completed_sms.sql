-- Tenant schema v029 — Invoice completed SMS notification toggle, template, and outbox event type

ALTER TABLE __SCHEMA__.notification_settings
  ADD COLUMN IF NOT EXISTS invoice_completed_enabled BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE __SCHEMA__.notification_templates
  DROP CONSTRAINT IF EXISTS notification_templates_event_chk;

ALTER TABLE __SCHEMA__.notification_templates
  ADD CONSTRAINT notification_templates_event_chk CHECK (
    event_type IN (
      'BOOKING_CONFIRMATION',
      'CANCELLATION',
      'RESCHEDULE',
      'APPROACHING_TURN',
      'SESSION_DELAY',
      'INVOICE_COMPLETED'
    )
  );

INSERT INTO __SCHEMA__.notification_templates
  (id, event_type, language, template_body, version, enabled, approval_status)
SELECT
  gen_random_uuid(),
  'INVOICE_COMPLETED',
  'en',
  'HelloDoc — Payment completed for invoice {{invoiceNumber}} ({{invoiceTotal}}) at {{clinicName}}. Thank you!',
  1,
  TRUE,
  'APPROVED'
WHERE NOT EXISTS (
  SELECT 1 FROM __SCHEMA__.notification_templates t
  WHERE t.event_type = 'INVOICE_COMPLETED' AND t.language = 'en' AND t.version = 1
);

ALTER TABLE __SCHEMA__.notification_outbox
  DROP CONSTRAINT IF EXISTS notification_outbox_event_chk;

ALTER TABLE __SCHEMA__.notification_outbox
  ADD CONSTRAINT notification_outbox_event_chk CHECK (
    event_type IN (
      'BOOKING_CONFIRMATION',
      'CANCELLATION',
      'RESCHEDULE',
      'APPROACHING_TURN',
      'SESSION_DELAY',
      'INVOICE_COMPLETED'
    )
  );

INSERT INTO __SCHEMA__.schema_migration (version)
VALUES ('029_invoice_completed_sms')
ON CONFLICT (version) DO NOTHING;
