-- CreateTable
CREATE TABLE IF NOT EXISTS "platform"."PauseReason" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "nameNormalized" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PauseReason_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "PauseReason_nameNormalized_key" ON "platform"."PauseReason"("nameNormalized");
CREATE INDEX IF NOT EXISTS "PauseReason_active_idx" ON "platform"."PauseReason"("active");
CREATE INDEX IF NOT EXISTS "PauseReason_name_idx" ON "platform"."PauseReason"("name");

-- Seed initial pause reasons
INSERT INTO "platform"."PauseReason" ("name", "nameNormalized", "active")
VALUES
  ('Doctor stepped out / emergency', 'doctor stepped out / emergency', true),
  ('Short break / refreshment', 'short break / refreshment', true),
  ('Equipment or system issue', 'equipment or system issue', true),
  ('Waiting for lab / diagnostic results', 'waiting for lab / diagnostic results', true)
ON CONFLICT ("nameNormalized") DO NOTHING;
