import type { Pool, PoolClient } from "pg";
import { z } from "zod";

import { getBackendPostgresPool } from "./postgresPool";

const MAX_BATCH_SIZE = 500;

const positiveInteger = z.number().int().positive();
const nonNegativeNumber = z.number().finite().nonnegative();
const positiveNumber = z.number().finite().positive();
const timestamp = z.string().datetime({ offset: true });
const unit = z.string().trim().min(1).max(100);
const source = z.string().trim().min(1).max(100);

function singleOrBatch<T extends z.ZodTypeAny>(recordSchema: T) {
  return z.union([
    recordSchema,
    z.array(recordSchema).min(1).max(MAX_BATCH_SIZE),
  ]);
}

export const componentPreparationRecordSchema = z.object({
  locationId: positiveInteger,
  componentId: positiveInteger,
  preparedAt: timestamp,
  amountPrepared: positiveNumber,
  unit,
  source: source.default("manual"),
  notes: z.string().trim().max(2_000).nullable().optional(),
});

export const componentPreparationRequestSchema = z.object({
  records: singleOrBatch(componentPreparationRecordSchema),
});

export const supplierReceiptItemSchema = z.object({
  supplierOrderItemId: positiveInteger.optional(),
  ingredientId: positiveInteger,
  orderedQuantity: nonNegativeNumber.nullable().optional(),
  orderedUnit: unit.nullable().optional(),
  receivedQuantity: nonNegativeNumber,
  receivedUnit: unit,
});

export const supplierReceiptRecordSchema = z
  .object({
    locationId: positiveInteger,
    alreadyRecorded: z.boolean().default(false),
    supplierOrderId: positiveInteger.optional(),
    supplierId: positiveInteger.nullable().optional(),
    orderedAt: timestamp.nullable().optional(),
    receivedAt: timestamp.optional(),
    invoiceId: positiveInteger.nullable().optional(),
    source: source.default("manual"),
    items: z.array(supplierReceiptItemSchema).max(MAX_BATCH_SIZE).default([]),
  })
  .superRefine((record, context) => {
    if (record.alreadyRecorded && record.supplierOrderId === undefined) {
      context.addIssue({
        code: "custom",
        path: ["supplierOrderId"],
        message: "supplierOrderId is required when alreadyRecorded is true",
      });
    }

    if (!record.alreadyRecorded && record.supplierOrderId !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["supplierOrderId"],
        message:
          "supplierOrderId must be omitted when alreadyRecorded is false",
      });
    }

    if (!record.alreadyRecorded && record.items.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "At least one item is required for a new supplier receipt",
      });
    }

    if (
      !record.alreadyRecorded &&
      record.items.some((item) => item.supplierOrderItemId !== undefined)
    ) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "New supplier receipts cannot reference existing line items",
      });
    }
  });

export const supplierReceiptRequestSchema = z.object({
  records: singleOrBatch(supplierReceiptRecordSchema),
});

export const inventoryObservationRecordSchema = z.object({
  locationId: positiveInteger,
  ingredientId: positiveInteger,
  observedAt: timestamp,
  quantityOnHand: nonNegativeNumber,
  unit,
  confidence: z.enum(["low", "medium", "high"]),
  source: source.default("manual"),
});

export const inventoryObservationRequestSchema = z.object({
  records: singleOrBatch(inventoryObservationRecordSchema),
});

export type ComponentPreparationRecord = z.infer<
  typeof componentPreparationRecordSchema
>;
export type ComponentPreparationRequest = z.infer<
  typeof componentPreparationRequestSchema
>;
export type SupplierReceiptItem = z.infer<typeof supplierReceiptItemSchema>;
export type SupplierReceiptRecord = z.infer<typeof supplierReceiptRecordSchema>;
export type SupplierReceiptRequest = z.infer<
  typeof supplierReceiptRequestSchema
>;
export type InventoryObservationRecord = z.infer<
  typeof inventoryObservationRecordSchema
>;
export type InventoryObservationRequest = z.infer<
  typeof inventoryObservationRequestSchema
>;

export interface ComponentPreparationResult {
  componentPreparationEventId: number;
  locationId: number;
  componentId: number;
  preparedAt: string;
  amountPrepared: number;
  unit: string;
  source: string | null;
  notes: string | null;
  createdAt: string | null;
}

export interface SupplierReceiptItemResult {
  supplierOrderItemId: number;
  ingredientId: number;
  orderedQuantity: number | null;
  orderedUnit: string | null;
  receivedQuantity: number;
  receivedUnit: string;
}

export interface SupplierReceiptResult {
  supplierOrderId: number;
  locationId: number;
  alreadyRecorded: boolean;
  receivedAt: string;
  items: SupplierReceiptItemResult[];
}

export interface InventoryObservationResult {
  inventoryObservationId: number;
  locationId: number;
  ingredientId: number;
  observedAt: string;
  quantityOnHand: number;
  unit: string;
  confidence: "low" | "medium" | "high";
  source: string | null;
  createdAt: string;
}

export class InventoryManagementInputError extends Error {
  constructor(
    message: string,
    readonly statusCode: 400 | 404 | 409,
  ) {
    super(message);
    this.name = "InventoryManagementInputError";
  }
}

export interface InventoryManagementDependencies {
  pool?: Pool;
}

function normalizeRecords<T>(records: T | T[]): T[] {
  return Array.isArray(records) ? records : [records];
}

async function inTransaction<T>(
  work: (client: PoolClient) => Promise<T>,
  dependencies?: InventoryManagementDependencies,
): Promise<T> {
  const pool = dependencies?.pool ?? getBackendPostgresPool();
  const client = await pool.connect();

  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    try {
      await client.query("rollback");
    } catch {
      // Preserve the original query error if rollback itself also fails.
    }
    throw error;
  } finally {
    client.release();
  }
}

interface ComponentPreparationRow {
  component_preparation_event_id: string | number;
  location_id: string | number;
  component_id: string | number;
  prepared_at: string;
  amount_prepared: number;
  unit: string;
  source: string | null;
  notes: string | null;
  created_at: string | null;
}

function mapComponentPreparation(
  row: ComponentPreparationRow,
): ComponentPreparationResult {
  return {
    componentPreparationEventId: Number(row.component_preparation_event_id),
    locationId: Number(row.location_id),
    componentId: Number(row.component_id),
    preparedAt: row.prepared_at,
    amountPrepared: row.amount_prepared,
    unit: row.unit,
    source: row.source,
    notes: row.notes,
    createdAt: row.created_at,
  };
}

export async function recordComponentPreparations(
  request: ComponentPreparationRequest,
  dependencies?: InventoryManagementDependencies,
): Promise<ComponentPreparationResult[]> {
  const records = normalizeRecords(request.records);

  return inTransaction(async (client) => {
    const results: ComponentPreparationResult[] = [];

    for (const record of records) {
      const query = await client.query<ComponentPreparationRow>(
        `insert into public.component_preparation (
					location_id,
					component_id,
					prepared_at,
					amount_prepared,
					unit,
					source,
					notes,
					created_at
				) values ($1, $2, $3, $4, $5, $6, $7, now())
				returning
					component_preparation_event_id,
					location_id,
					component_id,
					prepared_at::text,
					amount_prepared,
					unit,
					source,
					notes,
					created_at::text`,
        [
          record.locationId,
          record.componentId,
          record.preparedAt,
          record.amountPrepared,
          record.unit,
          record.source,
          record.notes ?? null,
        ],
      );

      results.push(mapComponentPreparation(query.rows[0]));
    }

    return results;
  }, dependencies);
}

interface SupplierOrderRow {
  supplier_order_id: string | number;
  location_id: string | number;
  received_at: string;
}

interface SupplierOrderItemRow {
  supplier_order_item_id: string | number;
  ingredient_id: string | number;
  ordered_quantity: number | null;
  ordered_unit: string | null;
  received_quantity: number;
  received_unit: string;
}

function mapSupplierOrderItem(
  row: SupplierOrderItemRow,
): SupplierReceiptItemResult {
  return {
    supplierOrderItemId: Number(row.supplier_order_item_id),
    ingredientId: Number(row.ingredient_id),
    orderedQuantity: row.ordered_quantity,
    orderedUnit: row.ordered_unit,
    receivedQuantity: row.received_quantity,
    receivedUnit: row.received_unit,
  };
}

async function createSupplierOrder(
  client: PoolClient,
  record: SupplierReceiptRecord,
  receivedAt: string,
): Promise<SupplierOrderRow> {
  const query = await client.query<SupplierOrderRow>(
    `insert into public.supplier_orders (
			location_id,
			supplier_id,
			ordered_at,
			received_at,
			status,
			invoice_id,
			source,
			created_at,
			updated_at
		) values ($1, $2, $3, $4, 'received', $5, $6, now(), now())
		returning supplier_order_id, location_id, received_at::text`,
    [
      record.locationId,
      record.supplierId ?? null,
      record.orderedAt ?? null,
      receivedAt,
      record.invoiceId ?? null,
      record.source,
    ],
  );

  return query.rows[0];
}

async function updateRecordedSupplierOrder(
  client: PoolClient,
  record: SupplierReceiptRecord,
  receivedAt: string,
): Promise<SupplierOrderRow> {
  const existing = await client.query<{
    supplier_order_id: string | number;
    location_id: string | number;
  }>(
    `select supplier_order_id, location_id
		from public.supplier_orders
		where supplier_order_id = $1
		for update`,
    [record.supplierOrderId],
  );

  if (existing.rows.length === 0) {
    throw new InventoryManagementInputError(
      `Supplier order ${record.supplierOrderId} was not found`,
      404,
    );
  }

  if (Number(existing.rows[0].location_id) !== record.locationId) {
    throw new InventoryManagementInputError(
      `Supplier order ${record.supplierOrderId} does not belong to location ${record.locationId}`,
      409,
    );
  }

  const query = await client.query<SupplierOrderRow>(
    `update public.supplier_orders
		set
			supplier_id = coalesce($2, supplier_id),
			ordered_at = coalesce($3, ordered_at),
			received_at = $4,
			status = 'received',
			invoice_id = coalesce($5, invoice_id),
			source = coalesce($6, source),
			updated_at = now()
		where supplier_order_id = $1
		returning supplier_order_id, location_id, received_at::text`,
    [
      record.supplierOrderId,
      record.supplierId ?? null,
      record.orderedAt ?? null,
      receivedAt,
      record.invoiceId ?? null,
      record.source,
    ],
  );

  return query.rows[0];
}

async function writeSupplierOrderItem(
  client: PoolClient,
  supplierOrderId: number,
  item: SupplierReceiptItem,
): Promise<SupplierReceiptItemResult> {
  if (item.supplierOrderItemId !== undefined) {
    const query = await client.query<SupplierOrderItemRow>(
      `update public.supplier_order_items
			set
				ingredient_id = $3,
				ordered_quantity = $4,
				ordered_unit = $5,
				received_quantity = $6,
				received_unit = $7
			where supplier_order_item_id = $1
			  and supplier_order_id = $2
			returning
				supplier_order_item_id,
				ingredient_id,
				ordered_quantity,
				ordered_unit,
				received_quantity,
				received_unit`,
      [
        item.supplierOrderItemId,
        supplierOrderId,
        item.ingredientId,
        item.orderedQuantity ?? null,
        item.orderedUnit ?? null,
        item.receivedQuantity,
        item.receivedUnit,
      ],
    );

    if (query.rows.length === 0) {
      throw new InventoryManagementInputError(
        `Supplier order item ${item.supplierOrderItemId} was not found on supplier order ${supplierOrderId}`,
        404,
      );
    }

    return mapSupplierOrderItem(query.rows[0]);
  }

  const query = await client.query<SupplierOrderItemRow>(
    `insert into public.supplier_order_items (
			supplier_order_id,
			ingredient_id,
			ordered_quantity,
			ordered_unit,
			received_quantity,
			received_unit
		) values ($1, $2, $3, $4, $5, $6)
		returning
			supplier_order_item_id,
			ingredient_id,
			ordered_quantity,
			ordered_unit,
			received_quantity,
			received_unit`,
    [
      supplierOrderId,
      item.ingredientId,
      item.orderedQuantity ?? null,
      item.orderedUnit ?? null,
      item.receivedQuantity,
      item.receivedUnit,
    ],
  );

  return mapSupplierOrderItem(query.rows[0]);
}

export async function recordSupplierReceipts(
  request: SupplierReceiptRequest,
  dependencies?: InventoryManagementDependencies,
): Promise<SupplierReceiptResult[]> {
  const records = normalizeRecords(request.records);

  return inTransaction(async (client) => {
    const results: SupplierReceiptResult[] = [];

    for (const record of records) {
      const receivedAt = record.receivedAt ?? new Date().toISOString();
      const supplierOrder = record.alreadyRecorded
        ? await updateRecordedSupplierOrder(client, record, receivedAt)
        : await createSupplierOrder(client, record, receivedAt);
      const supplierOrderId = Number(supplierOrder.supplier_order_id);
      const items: SupplierReceiptItemResult[] = [];

      for (const item of record.items) {
        items.push(await writeSupplierOrderItem(client, supplierOrderId, item));
      }

      results.push({
        supplierOrderId,
        locationId: Number(supplierOrder.location_id),
        alreadyRecorded: record.alreadyRecorded,
        receivedAt: supplierOrder.received_at,
        items,
      });
    }

    return results;
  }, dependencies);
}

interface InventoryObservationRow {
  inventory_observation_id: string | number;
  location_id: string | number;
  ingredient_id: string | number;
  observed_at: string;
  quantity_on_hand: number;
  unit: string;
  confidence: "low" | "medium" | "high";
  source: string | null;
  created_at: string;
}

function mapInventoryObservation(
  row: InventoryObservationRow,
): InventoryObservationResult {
  return {
    inventoryObservationId: Number(row.inventory_observation_id),
    locationId: Number(row.location_id),
    ingredientId: Number(row.ingredient_id),
    observedAt: row.observed_at,
    quantityOnHand: row.quantity_on_hand,
    unit: row.unit,
    confidence: row.confidence,
    source: row.source,
    createdAt: row.created_at,
  };
}

export async function recordInventoryObservations(
  request: InventoryObservationRequest,
  dependencies?: InventoryManagementDependencies,
): Promise<InventoryObservationResult[]> {
  const records = normalizeRecords(request.records);

  return inTransaction(async (client) => {
    const results: InventoryObservationResult[] = [];

    for (const record of records) {
      const query = await client.query<InventoryObservationRow>(
        `insert into public.inventory_observations (
					location_id,
					ingredient_id,
					observed_at,
					quantity_on_hand,
					unit,
					confidence,
					source,
					created_at
				) values ($1, $2, $3, $4, $5, $6, $7, now())
				returning
					inventory_observation_id,
					location_id,
					ingredient_id,
					observed_at::text,
					quantity_on_hand,
					unit,
					confidence,
					source,
					created_at::text`,
        [
          record.locationId,
          record.ingredientId,
          record.observedAt,
          record.quantityOnHand,
          record.unit,
          record.confidence,
          record.source,
        ],
      );

      results.push(mapInventoryObservation(query.rows[0]));
    }

    return results;
  }, dependencies);
}
