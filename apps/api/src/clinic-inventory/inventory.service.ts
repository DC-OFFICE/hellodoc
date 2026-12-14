import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ClinicContext } from '../clinic-context/clinic-context.service.js';
import { TenantSqlClient } from '../tenant-provisioning/tenant-sql.client.js';
import type {
  CreateBrandDto,
  CreateGrnDto,
  CreateStockItemDto,
  CreateSupplierDto,
  ListInventoryQueryDto,
  ListStockLedgerQueryDto,
  RecordSupplierPaymentDto,
  UpdateStockItemDto,
  UpdateSupplierDto,
} from './dto/inventory.dto.js';

type SupplierRow = {
  id: string;
  name: string;
  mobile_number: string;
  email: string | null;
  physical_address: string | null;
  active: boolean;
  created_at: Date;
  updated_at: Date;
  created_by: string;
  bills_count?: string;
  total_billed?: string;
  total_paid?: string;
};

type BrandRow = {
  id: string;
  name: string;
  active: boolean;
  created_at: Date;
  created_by: string;
  items_count?: string;
};

type StockItemRow = {
  id: string;
  brand_id: string;
  brand_name: string;
  name: string;
  measurement_type: string;
  buying_price: string;
  selling_price: string;
  current_stock: string;
  active: boolean;
  created_at: Date;
  updated_at: Date;
};

function cleanOptional(value?: string | null): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function serializeSupplier(row: SupplierRow) {
  return {
    id: row.id,
    name: row.name,
    mobileNumber: row.mobile_number,
    email: row.email,
    physicalAddress: row.physical_address,
    active: row.active ?? true,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
    createdBy: row.created_by,
    ...(row.bills_count !== undefined
      ? {
        billsCount: Number(row.bills_count ?? 0),
        totalBilled: Number(row.total_billed ?? 0).toFixed(2),
        totalPaid: Number(row.total_paid ?? 0).toFixed(2),
      }
      : {}),
  };
}

function serializeBrand(row: BrandRow) {
  return {
    id: row.id,
    name: row.name,
    active: row.active ?? true,
    createdAt: row.created_at.toISOString(),
    createdBy: row.created_by,
    ...(row.items_count !== undefined ? { itemsCount: Number(row.items_count) } : {}),
  };
}

function serializeStockItem(row: StockItemRow) {
  return {
    id: row.id,
    brandId: row.brand_id,
    brandName: row.brand_name,
    name: row.name,
    measurementType: row.measurement_type,
    buyingPrice: Number(row.buying_price).toFixed(2),
    sellingPrice: Number(row.selling_price).toFixed(2),
    currentStock: Number(row.current_stock),
    active: row.active,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

@Injectable()
export class InventoryService {
  constructor(private readonly sql: TenantSqlClient) { }

  async listSuppliers(ctx: ClinicContext, query: ListInventoryQueryDto) {
    return this.sql.withClient(async (client) => {
      const conditions: string[] = [];
      const params: unknown[] = [];
      if (query.activeOnly) {
        conditions.push('s.active = TRUE');
      }
      const search = cleanOptional(query.search);
      if (search) {
        params.push(`%${search}%`);
        conditions.push(
          `(s.name ILIKE $${params.length} OR s.mobile_number ILIKE $${params.length} OR COALESCE(s.email, '') ILIKE $${params.length})`,
        );
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await client.query<SupplierRow>(
        `SELECT s.*,
                COALESCE(g.bills_count, 0)::text AS bills_count,
                COALESCE(g.total_billed, 0)::text AS total_billed,
                COALESCE(p.total_paid, 0)::text AS total_paid
         FROM ${ctx.quotedSchema}.suppliers s
         LEFT JOIN (
           SELECT supplier_id, COUNT(*) AS bills_count, COALESCE(SUM(total_amount), 0) AS total_billed
           FROM ${ctx.quotedSchema}.grns
           GROUP BY supplier_id
         ) g ON g.supplier_id = s.id
         LEFT JOIN (
           SELECT supplier_id, COALESCE(SUM(amount), 0) AS total_paid
           FROM ${ctx.quotedSchema}.supplier_payments
           GROUP BY supplier_id
         ) p ON p.supplier_id = s.id
         ${where}
         ORDER BY s.created_at DESC`,
        params,
      );

      return { items: result.rows.map(serializeSupplier) };
    });
  }

  async createSupplier(ctx: ClinicContext, dto: CreateSupplierDto) {
    const id = randomUUID();
    const name = dto.name.trim();
    const mobileNumber = dto.mobileNumber.trim();
    const email = cleanOptional(dto.email);
    const physicalAddress = cleanOptional(dto.physicalAddress);

    return this.sql.withClient(async (client) => {
      const result = await client.query<SupplierRow>(
        `INSERT INTO ${ctx.quotedSchema}.suppliers
           (id, name, mobile_number, email, physical_address, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [id, name, mobileNumber, email, physicalAddress, ctx.userId],
      );
      return serializeSupplier(result.rows[0]);
    });
  }

  async updateSupplier(ctx: ClinicContext, supplierId: string, dto: UpdateSupplierDto) {
    return this.sql.withClient(async (client) => {
      const currentRes = await client.query<SupplierRow>(
        `SELECT * FROM ${ctx.quotedSchema}.suppliers WHERE id = $1`,
        [supplierId],
      );
      const current = currentRes.rows[0];
      if (!current) {
        throw new NotFoundException('Supplier not found');
      }

      const nextEmail = dto.email !== undefined ? cleanOptional(dto.email) : current.email;
      if (nextEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        throw new BadRequestException('Enter a valid email address');
      }

      const result = await client.query<SupplierRow>(
        `UPDATE ${ctx.quotedSchema}.suppliers
         SET name = $2,
             mobile_number = $3,
             email = $4,
             physical_address = $5,
             active = $6,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          supplierId,
          dto.name !== undefined ? dto.name.trim() : current.name,
          dto.mobileNumber !== undefined ? dto.mobileNumber.trim() : current.mobile_number,
          nextEmail,
          dto.physicalAddress !== undefined
            ? cleanOptional(dto.physicalAddress)
            : current.physical_address,
          dto.active !== undefined ? dto.active : current.active,
        ],
      );
      return serializeSupplier(result.rows[0]);
    });
  }

  async setSupplierActive(ctx: ClinicContext, supplierId: string, active: boolean) {
    return this.sql.withClient(async (client) => {
      const result = await client.query<SupplierRow>(
        `UPDATE ${ctx.quotedSchema}.suppliers
         SET active = $2, updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [supplierId, active],
      );
      if (result.rowCount === 0) {
        throw new NotFoundException('Supplier not found');
      }
      return serializeSupplier(result.rows[0]);
    });
  }

  async getSupplierProfile(ctx: ClinicContext, supplierId: string) {
    return this.sql.withClient(async (client) => {
      const supplierRes = await client.query<SupplierRow>(
        `SELECT * FROM ${ctx.quotedSchema}.suppliers WHERE id = $1`,
        [supplierId],
      );
      const supplierRow = supplierRes.rows[0];
      if (!supplierRow) {
        throw new NotFoundException('Supplier not found');
      }

      const paymentsRes = await client.query<{
        id: string;
        supplier_id: string;
        grn_id: string | null;
        grn_number: string | null;
        amount: string;
        payment_method: string;
        reference_no: string | null;
        paid_at: Date;
        created_by: string;
      }>(
        `SELECT sp.*, g.grn_number
         FROM ${ctx.quotedSchema}.supplier_payments sp
         LEFT JOIN ${ctx.quotedSchema}.grns g ON g.id = sp.grn_id
         WHERE sp.supplier_id = $1
         ORDER BY sp.paid_at DESC`,
        [supplierId],
      );

      const purchasedRes = await client.query<{
        id: string;
        grn_id: string;
        grn_number: string;
        stock_item_id: string;
        item_name: string;
        brand_name: string;
        measurement_type: string;
        quantity: string;
        buying_price: string;
        selling_price: string;
        line_total: string;
        purchased_at: Date;
      }>(
        `SELECT gi.id,
                gi.grn_id,
                g.grn_number,
                gi.stock_item_id,
                si.name AS item_name,
                sb.name AS brand_name,
                si.measurement_type,
                gi.quantity,
                gi.buying_price,
                gi.selling_price,
                gi.line_total,
                g.created_at AS purchased_at
         FROM ${ctx.quotedSchema}.grn_items gi
         JOIN ${ctx.quotedSchema}.grns g ON g.id = gi.grn_id
         JOIN ${ctx.quotedSchema}.stock_items si ON si.id = gi.stock_item_id
         JOIN ${ctx.quotedSchema}.stock_brands sb ON sb.id = si.brand_id
         WHERE g.supplier_id = $1
         ORDER BY g.created_at DESC, gi.id ASC`,
        [supplierId],
      );

      const billsRes = await client.query<{
        id: string;
        grn_number: string;
        total_amount: string;
        notes: string | null;
        created_at: Date;
        items_count: string;
      }>(
        `SELECT g.id,
                g.grn_number,
                g.total_amount,
                g.notes,
                g.created_at,
                COUNT(gi.id)::text AS items_count
         FROM ${ctx.quotedSchema}.grns g
         LEFT JOIN ${ctx.quotedSchema}.grn_items gi ON gi.grn_id = g.id
         WHERE g.supplier_id = $1
         GROUP BY g.id
         ORDER BY g.created_at DESC`,
        [supplierId],
      );

      return {
        supplier: serializeSupplier(supplierRow),
        payments: paymentsRes.rows.map((row) => ({
          id: row.id,
          supplierId: row.supplier_id,
          grnId: row.grn_id,
          grnNumber: row.grn_number,
          amount: Number(row.amount).toFixed(2),
          paymentMethod: row.payment_method,
          referenceNo: row.reference_no,
          paidAt: row.paid_at.toISOString(),
          createdBy: row.created_by,
        })),
        purchasedItems: purchasedRes.rows.map((row) => ({
          id: row.id,
          grnId: row.grn_id,
          grnNumber: row.grn_number,
          stockItemId: row.stock_item_id,
          itemName: row.item_name,
          brandName: row.brand_name,
          measurementType: row.measurement_type,
          quantity: Number(row.quantity),
          buyingPrice: Number(row.buying_price).toFixed(2),
          sellingPrice: Number(row.selling_price).toFixed(2),
          lineTotal: Number(row.line_total).toFixed(2),
          purchasedAt: row.purchased_at.toISOString(),
        })),
        bills: billsRes.rows.map((row) => ({
          id: row.id,
          grnNumber: row.grn_number,
          totalAmount: Number(row.total_amount).toFixed(2),
          notes: row.notes,
          createdAt: row.created_at.toISOString(),
          itemsCount: Number(row.items_count),
        })),
      };
    });
  }

  async recordSupplierPayment(
    ctx: ClinicContext,
    supplierId: string,
    dto: RecordSupplierPaymentDto,
  ) {
    return this.sql.withClient(async (client) => {
      const sup = await client.query<{ id: string }>(
        `SELECT id FROM ${ctx.quotedSchema}.suppliers WHERE id = $1`,
        [supplierId],
      );
      if (sup.rowCount === 0) {
        throw new NotFoundException('Supplier not found');
      }

      if (dto.grnId) {
        const grn = await client.query<{ id: string }>(
          `SELECT id FROM ${ctx.quotedSchema}.grns WHERE id = $1 AND supplier_id = $2`,
          [dto.grnId, supplierId],
        );
        if (grn.rowCount === 0) {
          throw new BadRequestException('Selected GRN does not belong to this supplier');
        }
      }

      const id = randomUUID();
      const paidAt = dto.paidAt ? new Date(dto.paidAt) : new Date();
      const result = await client.query<{
        id: string;
        supplier_id: string;
        grn_id: string | null;
        amount: string;
        payment_method: string;
        reference_no: string | null;
        paid_at: Date;
        created_by: string;
      }>(
        `INSERT INTO ${ctx.quotedSchema}.supplier_payments
           (id, supplier_id, grn_id, amount, payment_method, reference_no, paid_at, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          id,
          supplierId,
          dto.grnId ?? null,
          dto.amount.toFixed(2),
          dto.paymentMethod.trim(),
          cleanOptional(dto.referenceNo),
          paidAt,
          ctx.userId,
        ],
      );

      const row = result.rows[0];
      return {
        id: row.id,
        supplierId: row.supplier_id,
        grnId: row.grn_id,
        amount: Number(row.amount).toFixed(2),
        paymentMethod: row.payment_method,
        referenceNo: row.reference_no,
        paidAt: row.paid_at.toISOString(),
        createdBy: row.created_by,
      };
    });
  }

  async listBrands(ctx: ClinicContext, query?: ListInventoryQueryDto) {
    return this.sql.withClient(async (client) => {
      const where = query?.activeOnly ? 'WHERE sb.active = TRUE' : '';
      const result = await client.query<BrandRow>(
        `SELECT sb.*, COUNT(si.id)::text AS items_count
         FROM ${ctx.quotedSchema}.stock_brands sb
         LEFT JOIN ${ctx.quotedSchema}.stock_items si ON si.brand_id = sb.id
         ${where}
         GROUP BY sb.id
         ORDER BY sb.name ASC`,
      );
      return { items: result.rows.map(serializeBrand) };
    });
  }

  async setBrandActive(ctx: ClinicContext, brandId: string, active: boolean) {
    return this.sql.withClient(async (client) => {
      const result = await client.query<BrandRow>(
        `UPDATE ${ctx.quotedSchema}.stock_brands
         SET active = $2
         WHERE id = $1
         RETURNING *`,
        [brandId, active],
      );
      if (result.rowCount === 0) {
        throw new NotFoundException('Brand not found');
      }
      return serializeBrand(result.rows[0]);
    });
  }

  async deleteBrand(ctx: ClinicContext, brandId: string) {
    return this.sql.withClient(async (client) => {
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM ${ctx.quotedSchema}.stock_brands WHERE id = $1`,
        [brandId],
      );
      if (existing.rowCount === 0) {
        throw new NotFoundException('Brand not found');
      }

      const used = await client.query<{ id: string }>(
        `SELECT id FROM ${ctx.quotedSchema}.stock_items WHERE brand_id = $1 LIMIT 1`,
        [brandId],
      );
      if ((used.rowCount ?? 0) > 0) {
        throw new ConflictException(
          'Cannot delete this brand because it is used by existing stock items',
        );
      }

      await client.query(`DELETE FROM ${ctx.quotedSchema}.stock_brands WHERE id = $1`, [
        brandId,
      ]);
      return { deleted: true };
    });
  }

  async createBrand(ctx: ClinicContext, dto: CreateBrandDto) {
    const name = dto.name.trim();
    return this.sql.withClient(async (client) => {
      const existing = await client.query<{ id: string }>(
        `SELECT id FROM ${ctx.quotedSchema}.stock_brands WHERE LOWER(name) = LOWER($1)`,
        [name],
      );
      if ((existing.rowCount ?? 0) > 0) {
        throw new ConflictException('A brand with this name already exists');
      }

      const id = randomUUID();
      const result = await client.query<BrandRow>(
        `INSERT INTO ${ctx.quotedSchema}.stock_brands (id, name, created_by)
         VALUES ($1, $2, $3)
         RETURNING *`,
        [id, name, ctx.userId],
      );
      return serializeBrand(result.rows[0]);
    });
  }

  async listStockItems(ctx: ClinicContext, query: ListInventoryQueryDto) {
    return this.sql.withClient(async (client) => {
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (query.activeOnly) {
        conditions.push('si.active = TRUE');
        conditions.push('sb.active = TRUE');
      }
      const search = cleanOptional(query.search);
      if (search) {
        params.push(`%${search}%`);
        conditions.push(
          `(si.name ILIKE $${params.length} OR sb.name ILIKE $${params.length} OR si.measurement_type ILIKE $${params.length})`,
        );
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await client.query<StockItemRow>(
        `SELECT si.*, sb.name AS brand_name
         FROM ${ctx.quotedSchema}.stock_items si
         JOIN ${ctx.quotedSchema}.stock_brands sb ON sb.id = si.brand_id
         ${where}
         ORDER BY si.created_at DESC`,
        params,
      );

      return { items: result.rows.map(serializeStockItem) };
    });
  }

  async createStockItem(ctx: ClinicContext, dto: CreateStockItemDto) {
    return this.sql.withClient(async (client) => {
      const brandRes = await client.query<{ id: string; name: string; active: boolean }>(
        `SELECT id, name, active FROM ${ctx.quotedSchema}.stock_brands WHERE id = $1`,
        [dto.brandId],
      );
      const brand = brandRes.rows[0];
      if (!brand) {
        throw new BadRequestException('Selected brand does not exist');
      }
      if (!brand.active) {
        throw new BadRequestException('Selected brand is inactive');
      }

      const id = randomUUID();
      const result = await client.query<Omit<StockItemRow, 'brand_name'>>(
        `INSERT INTO ${ctx.quotedSchema}.stock_items
           (id, brand_id, name, measurement_type, buying_price, selling_price, current_stock, active, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, 0, TRUE, $7)
         RETURNING *`,
        [
          id,
          dto.brandId,
          dto.name.trim(),
          dto.measurementType.trim(),
          dto.buyingPrice.toFixed(2),
          dto.sellingPrice.toFixed(2),
          ctx.userId,
        ],
      );

      return serializeStockItem({ ...result.rows[0], brand_name: brand.name });
    });
  }

  async updateStockItem(ctx: ClinicContext, id: string, dto: UpdateStockItemDto) {
    return this.sql.withClient(async (client) => {
      const currentRes = await client.query<Omit<StockItemRow, 'brand_name'>>(
        `SELECT * FROM ${ctx.quotedSchema}.stock_items WHERE id = $1`,
        [id],
      );
      const current = currentRes.rows[0];
      if (!current) {
        throw new NotFoundException('Stock item not found');
      }

      const brandId = dto.brandId ?? current.brand_id;
      const brandRes = await client.query<{ id: string; name: string; active: boolean }>(
        `SELECT id, name, active FROM ${ctx.quotedSchema}.stock_brands WHERE id = $1`,
        [brandId],
      );
      const brand = brandRes.rows[0];
      if (!brand) {
        throw new BadRequestException('Selected brand does not exist');
      }
      if (brandId !== current.brand_id && !brand.active) {
        throw new BadRequestException('Selected brand is inactive');
      }

      const result = await client.query<Omit<StockItemRow, 'brand_name'>>(
        `UPDATE ${ctx.quotedSchema}.stock_items
         SET brand_id = $2,
             name = $3,
             measurement_type = $4,
             buying_price = $5,
             selling_price = $6,
             active = $7,
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          id,
          brandId,
          dto.name !== undefined ? dto.name.trim() : current.name,
          dto.measurementType !== undefined
            ? dto.measurementType.trim()
            : current.measurement_type,
          dto.buyingPrice !== undefined ? dto.buyingPrice.toFixed(2) : current.buying_price,
          dto.sellingPrice !== undefined ? dto.sellingPrice.toFixed(2) : current.selling_price,
          dto.active !== undefined ? dto.active : current.active,
        ],
      );

      return serializeStockItem({ ...result.rows[0], brand_name: brand.name });
    });
  }

  async listGrns(ctx: ClinicContext) {
    return this.sql.withClient(async (client) => {
      const result = await client.query<{
        id: string;
        grn_number: string;
        supplier_id: string;
        supplier_name: string;
        total_amount: string;
        notes: string | null;
        created_at: Date;
        created_by: string;
        items_count: string;
      }>(
        `SELECT g.*,
                s.name AS supplier_name,
                COUNT(gi.id)::text AS items_count
         FROM ${ctx.quotedSchema}.grns g
         JOIN ${ctx.quotedSchema}.suppliers s ON s.id = g.supplier_id
         LEFT JOIN ${ctx.quotedSchema}.grn_items gi ON gi.grn_id = g.id
         GROUP BY g.id, s.name
         ORDER BY g.created_at DESC`,
      );

      return {
        items: result.rows.map((row) => ({
          id: row.id,
          grnNumber: row.grn_number,
          supplierId: row.supplier_id,
          supplierName: row.supplier_name,
          totalAmount: Number(row.total_amount).toFixed(2),
          notes: row.notes,
          itemsCount: Number(row.items_count),
          createdAt: row.created_at.toISOString(),
          createdBy: row.created_by,
        })),
      };
    });
  }

  async getGrnDetail(ctx: ClinicContext, grnId: string) {
    return this.sql.withClient(async (client) => {
      const grnRes = await client.query<{
        id: string;
        grn_number: string;
        supplier_id: string;
        supplier_name: string;
        total_amount: string;
        notes: string | null;
        created_at: Date;
        created_by: string;
      }>(
        `SELECT g.*, s.name AS supplier_name
         FROM ${ctx.quotedSchema}.grns g
         JOIN ${ctx.quotedSchema}.suppliers s ON s.id = g.supplier_id
         WHERE g.id = $1`,
        [grnId],
      );
      const grn = grnRes.rows[0];
      if (!grn) {
        throw new NotFoundException('GRN not found');
      }

      const itemsRes = await client.query<{
        id: string;
        stock_item_id: string;
        item_name: string;
        brand_name: string;
        measurement_type: string;
        quantity: string;
        buying_price: string;
        selling_price: string;
        line_total: string;
      }>(
        `SELECT gi.id,
                gi.stock_item_id,
                si.name AS item_name,
                sb.name AS brand_name,
                si.measurement_type,
                gi.quantity,
                gi.buying_price,
                gi.selling_price,
                gi.line_total
         FROM ${ctx.quotedSchema}.grn_items gi
         JOIN ${ctx.quotedSchema}.stock_items si ON si.id = gi.stock_item_id
         JOIN ${ctx.quotedSchema}.stock_brands sb ON sb.id = si.brand_id
         WHERE gi.grn_id = $1
         ORDER BY gi.id ASC`,
        [grnId],
      );

      return {
        grn: {
          id: grn.id,
          grnNumber: grn.grn_number,
          supplierId: grn.supplier_id,
          supplierName: grn.supplier_name,
          totalAmount: Number(grn.total_amount).toFixed(2),
          notes: grn.notes,
          createdAt: grn.created_at.toISOString(),
          createdBy: grn.created_by,
        },
        items: itemsRes.rows.map((row) => ({
          id: row.id,
          stockItemId: row.stock_item_id,
          itemName: row.item_name,
          brandName: row.brand_name,
          measurementType: row.measurement_type,
          quantity: Number(row.quantity),
          buyingPrice: Number(row.buying_price).toFixed(2),
          sellingPrice: Number(row.selling_price).toFixed(2),
          lineTotal: Number(row.line_total).toFixed(2),
        })),
      };
    });
  }

  async createGrn(ctx: ClinicContext, dto: CreateGrnDto) {
    return this.sql.withClient(async (client) => {
      await client.query('BEGIN');
      try {
        const supRes = await client.query<{ id: string; name: string }>(
          `SELECT id, name FROM ${ctx.quotedSchema}.suppliers WHERE id = $1`,
          [dto.supplierId],
        );
        const supplier = supRes.rows[0];
        if (!supplier) {
          throw new BadRequestException('Selected supplier does not exist');
        }

        const seqRes = await client.query<{ grn_seq: string }>(
          `UPDATE ${ctx.quotedSchema}.inventory_sequences
           SET grn_seq = grn_seq + 1
           WHERE id = TRUE
           RETURNING grn_seq`,
        );
        const seqNum = Number(seqRes.rows[0]?.grn_seq ?? 1);
        const grnNumber = `GRN-${String(seqNum).padStart(5, '0')}`;
        const grnId = randomUUID();

        let totalAmount = 0;
        const preparedLines = dto.items.map((item) => {
          const lineTotal = Math.round(item.quantity * item.buyingPrice * 100) / 100;
          totalAmount += lineTotal;
          return { ...item, lineTotal };
        });

        const grnDate = dto.grnDate ? new Date(dto.grnDate) : new Date();

        const grnRes = await client.query<{
          id: string;
          grn_number: string;
          supplier_id: string;
          total_amount: string;
          notes: string | null;
          created_at: Date;
          created_by: string;
        }>(
          `INSERT INTO ${ctx.quotedSchema}.grns
             (id, grn_number, supplier_id, total_amount, notes, created_at, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING *`,
          [
            grnId,
            grnNumber,
            dto.supplierId,
            totalAmount.toFixed(2),
            cleanOptional(dto.notes),
            grnDate,
            ctx.userId,
          ],
        );

        for (const line of preparedLines) {
          const stockRes = await client.query<{ id: string; current_stock: string }>(
            `SELECT id, current_stock
             FROM ${ctx.quotedSchema}.stock_items
             WHERE id = $1
             FOR UPDATE`,
            [line.stockItemId],
          );
          const stockItem = stockRes.rows[0];
          if (!stockItem) {
            throw new BadRequestException('One of the selected stock items does not exist');
          }

          const newStock = Math.round((Number(stockItem.current_stock) + line.quantity) * 100) / 100;

          await client.query(
            `INSERT INTO ${ctx.quotedSchema}.grn_items
               (id, grn_id, stock_item_id, quantity, buying_price, selling_price, line_total)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              randomUUID(),
              grnId,
              line.stockItemId,
              line.quantity,
              line.buyingPrice.toFixed(2),
              line.sellingPrice.toFixed(2),
              line.lineTotal.toFixed(2),
            ],
          );

          await client.query(
            `UPDATE ${ctx.quotedSchema}.stock_items
             SET current_stock = $2,
                 buying_price = $3,
                 selling_price = $4,
                 updated_at = NOW()
             WHERE id = $1`,
            [
              line.stockItemId,
              newStock,
              line.buyingPrice.toFixed(2),
              line.sellingPrice.toFixed(2),
            ],
          );

          await client.query(
            `INSERT INTO ${ctx.quotedSchema}.stock_ledger
               (id, stock_item_id, transaction_date, in_out_type, credit_qty, debit_qty, balance_after, reference_id, reference_number)
             VALUES ($1, $2, $3, 'GRN', $4, 0, $5, $6, $7)`,
            [randomUUID(), line.stockItemId, grnDate, line.quantity, newStock, grnId, grnNumber],
          );
        }

        if (dto.payment && dto.payment.amount > 0) {
          await client.query(
            `INSERT INTO ${ctx.quotedSchema}.supplier_payments
               (id, supplier_id, grn_id, amount, payment_method, reference_no, paid_at, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              randomUUID(),
              dto.supplierId,
              grnId,
              dto.payment.amount.toFixed(2),
              dto.payment.paymentMethod,
              cleanOptional(dto.payment.referenceNo),
              grnDate,
              ctx.userId,
            ],
          );
        }

        await client.query('COMMIT');
        const created = grnRes.rows[0];
        return {
          id: created.id,
          grnNumber: created.grn_number,
          supplierId: created.supplier_id,
          supplierName: supplier.name,
          totalAmount: Number(created.total_amount).toFixed(2),
          notes: created.notes,
          itemsCount: preparedLines.length,
          createdAt: created.created_at.toISOString(),
          createdBy: created.created_by,
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    });
  }

  async listStockLedger(ctx: ClinicContext, query: ListStockLedgerQueryDto) {
    return this.sql.withClient(async (client) => {
      const conditions: string[] = [];
      const params: unknown[] = [];

      if (query.stockItemId) {
        params.push(query.stockItemId);
        conditions.push(`sl.stock_item_id = $${params.length}`);
      }
      if (query.inOutType) {
        params.push(query.inOutType);
        conditions.push(`sl.in_out_type = $${params.length}`);
      }
      if (query.from) {
        params.push(query.from);
        conditions.push(`sl.transaction_date >= $${params.length}::timestamptz`);
      }
      if (query.to) {
        params.push(query.to);
        conditions.push(`sl.transaction_date <= ($${params.length}::date + INTERVAL '1 day')`);
      }

      const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      const result = await client.query<{
        id: string;
        stock_item_id: string;
        item_name: string;
        brand_name: string;
        measurement_type: string;
        transaction_date: Date;
        in_out_type: 'GRN' | 'SELL';
        credit_qty: string;
        debit_qty: string;
        balance_after: string;
        reference_id: string;
        reference_number: string;
      }>(
        `SELECT sl.*,
                si.name AS item_name,
                sb.name AS brand_name,
                si.measurement_type
         FROM ${ctx.quotedSchema}.stock_ledger sl
         JOIN ${ctx.quotedSchema}.stock_items si ON si.id = sl.stock_item_id
         JOIN ${ctx.quotedSchema}.stock_brands sb ON sb.id = si.brand_id
         ${where}
         ORDER BY sl.created_at DESC, sl.reference_number DESC, sl.id DESC
         LIMIT 500`,
        params,
      );

      return {
        items: result.rows.map((row) => ({
          id: row.id,
          stockItemId: row.stock_item_id,
          itemName: row.item_name,
          brandName: row.brand_name,
          measurementType: row.measurement_type,
          transactionDate: row.transaction_date.toISOString(),
          inOutType: row.in_out_type,
          creditQty: Number(row.credit_qty),
          debitQty: Number(row.debit_qty),
          balanceAfter: Number(row.balance_after),
          referenceId: row.reference_id,
          referenceNumber: row.reference_number,
        })),
      };
    });
  }
}
