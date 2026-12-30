import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { PrismaPlatformService } from '../platform/prisma-platform.service.js';

/**
 * Idempotently copies active Platform Lab Service Templates into a tenant schema's
 * `lab_services` and `lab_service_items` tables without overwriting clinic customizations.
 */
export async function syncPlatformLabTemplatesToSchema(
  prisma: PrismaPlatformService,
  client: PoolClient,
  quotedSchema: string,
  createdByUserId: string,
): Promise<number> {
  const templates = await prisma.labServiceTemplate.findMany({
    where: { active: true },
    orderBy: { name: 'asc' },
    include: {
      items: {
        orderBy: [{ sortOrder: 'asc' }, { itemName: 'asc' }],
      },
    },
  });

  if (templates.length === 0) return 0;

  const existingRes = await client.query<{
    source_template_id: string | null;
    service_code: string;
  }>(
    `SELECT source_template_id::text AS source_template_id, service_code
     FROM ${quotedSchema}.lab_services`,
  );

  const syncedTemplateIds = new Set<string>();
  const usedCodes = new Set<string>();
  for (const row of existingRes.rows) {
    if (row.source_template_id) syncedTemplateIds.add(row.source_template_id);
    usedCodes.add(row.service_code.toLowerCase());
  }

  const missing = templates.filter((t) => !syncedTemplateIds.has(t.id));
  if (missing.length === 0) return 0;

  let insertedCount = 0;

  for (const tpl of missing) {
    let code = tpl.serviceCode.trim().toUpperCase();
    if (usedCodes.has(code.toLowerCase())) {
      let suffix = 1;
      while (usedCodes.has(`${code}-${suffix}`.toLowerCase())) {
        suffix += 1;
      }
      code = `${code}-${suffix}`;
    }

    const labServiceId = randomUUID();
    const insertRes = await client.query<{ id: string }>(
      `INSERT INTO ${quotedSchema}.lab_services
         (id, service_code, name, selling_price, active, created_by, source_template_id, is_customized)
       VALUES ($1, $2, $3, $4, TRUE, $5, $6, FALSE)
       ON CONFLICT (source_template_id) WHERE source_template_id IS NOT NULL DO NOTHING
       RETURNING id`,
      [
        labServiceId,
        code,
        tpl.name.trim(),
        Number(tpl.defaultSellingPrice).toFixed(2),
        createdByUserId,
        tpl.id,
      ],
    );

    if ((insertRes.rowCount ?? 0) === 0) continue;
    usedCodes.add(code.toLowerCase());
    insertedCount += 1;

    for (const item of tpl.items) {
      await client.query(
        `INSERT INTO ${quotedSchema}.lab_service_items
           (id, lab_service_id, stock_item_id, template_item_name, measurement_type, quantity, unit_cost_snapshot)
         VALUES ($1, $2, NULL, $3, $4, $5, '0.00')`,
        [
          randomUUID(),
          labServiceId,
          item.itemName.trim(),
          item.measurementType.trim().toUpperCase() || 'PCS',
          Number(item.defaultQuantity).toFixed(2),
        ],
      );
    }
  }

  return insertedCount;
}
