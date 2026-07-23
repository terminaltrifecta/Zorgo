import { describe, expect, it, vi } from "vitest";

import {
  componentPreparationRequestSchema,
  recordComponentPreparations,
  recordSupplierReceipts,
  supplierReceiptRequestSchema,
} from "./inventory_management";

type QueryResult = { rows: unknown[] };

function makePool(
  onQuery: (sql: string, values?: unknown[]) => Promise<QueryResult>,
) {
  const queries: Array<{ sql: string; values?: unknown[] }> = [];
  const release = vi.fn();
  const client = {
    query: vi.fn(async (sql: string, values?: unknown[]) => {
      queries.push({ sql, values });
      return onQuery(sql, values);
    }),
    release,
  };

  return {
    pool: { connect: vi.fn(async () => client) } as never,
    queries,
    release,
  };
}

describe("inventory management input schemas", () => {
  it("defaults supplier receipts to not already recorded", () => {
    const request = supplierReceiptRequestSchema.parse({
      records: {
        locationId: 12,
        items: [
          {
            ingredientId: 91,
            receivedQuantity: 4,
            receivedUnit: "case",
          },
        ],
      },
    });

    expect(Array.isArray(request.records)).toBe(false);
    if (!Array.isArray(request.records)) {
      expect(request.records.alreadyRecorded).toBe(false);
      expect(request.records.source).toBe("manual");
    }
  });

  it("requires an order id when alreadyRecorded is true", () => {
    const result = supplierReceiptRequestSchema.safeParse({
      records: {
        locationId: 12,
        alreadyRecorded: true,
        items: [],
      },
    });

    expect(result.success).toBe(false);
  });
});

describe("inventory management transactions", () => {
  it("commits a batch of component preparations together", async () => {
    let inserted = 0;
    const database = makePool(async (sql) => {
      if (!sql.startsWith("insert into")) return { rows: [] };
      inserted += 1;
      return {
        rows: [
          {
            component_preparation_event_id: String(inserted),
            location_id: "12",
            component_id: "345",
            prepared_at: `2026-07-22T1${inserted}:00:00+00:00`,
            amount_prepared: 10,
            unit: "unit",
            source: "manual",
            notes: null,
            created_at: "2026-07-22T12:00:00+00:00",
          },
        ],
      };
    });
    const request = componentPreparationRequestSchema.parse({
      records: [
        {
          locationId: 12,
          componentId: 345,
          preparedAt: "2026-07-22T11:00:00Z",
          amountPrepared: 10,
          unit: "unit",
        },
        {
          locationId: 12,
          componentId: 345,
          preparedAt: "2026-07-22T12:00:00Z",
          amountPrepared: 10,
          unit: "unit",
        },
      ],
    });

    const result = await recordComponentPreparations(request, {
      pool: database.pool,
    });

    expect(result).toHaveLength(2);
    expect(result[0].locationId).toBe(12);
    expect(database.queries.map(({ sql }) => sql)).toEqual([
      "begin",
      expect.stringContaining("insert into public.component_preparation"),
      expect.stringContaining("insert into public.component_preparation"),
      "commit",
    ]);
    expect(database.release).toHaveBeenCalledOnce();
  });

  it("rolls back the complete request when one write fails", async () => {
    let inserted = 0;
    const database = makePool(async (sql) => {
      if (!sql.startsWith("insert into")) return { rows: [] };
      inserted += 1;
      if (inserted === 2) throw new Error("database failure");
      return {
        rows: [
          {
            component_preparation_event_id: "1",
            location_id: "12",
            component_id: "345",
            prepared_at: "2026-07-22T11:00:00+00:00",
            amount_prepared: 10,
            unit: "unit",
            source: "manual",
            notes: null,
            created_at: "2026-07-22T12:00:00+00:00",
          },
        ],
      };
    });
    const request = componentPreparationRequestSchema.parse({
      records: [
        {
          locationId: 12,
          componentId: 345,
          preparedAt: "2026-07-22T11:00:00Z",
          amountPrepared: 10,
          unit: "unit",
        },
        {
          locationId: 12,
          componentId: 345,
          preparedAt: "2026-07-22T12:00:00Z",
          amountPrepared: 10,
          unit: "unit",
        },
      ],
    });

    await expect(
      recordComponentPreparations(request, { pool: database.pool }),
    ).rejects.toThrow("database failure");
    expect(database.queries.at(-1)?.sql).toBe("rollback");
    expect(database.queries.some(({ sql }) => sql === "commit")).toBe(false);
    expect(database.release).toHaveBeenCalledOnce();
  });

  it("creates a supplier order and its items in one transaction", async () => {
    const database = makePool(async (sql) => {
      if (sql.includes("insert into public.supplier_orders")) {
        return {
          rows: [
            {
              supplier_order_id: "50",
              location_id: "12",
              received_at: "2026-07-22T16:00:00+00:00",
            },
          ],
        };
      }
      if (sql.includes("insert into public.supplier_order_items")) {
        return {
          rows: [
            {
              supplier_order_item_id: "51",
              ingredient_id: "91",
              ordered_quantity: 4,
              ordered_unit: "case",
              received_quantity: 4,
              received_unit: "case",
            },
          ],
        };
      }
      return { rows: [] };
    });
    const request = supplierReceiptRequestSchema.parse({
      records: {
        locationId: 12,
        receivedAt: "2026-07-22T16:00:00Z",
        items: [
          {
            ingredientId: 91,
            orderedQuantity: 4,
            orderedUnit: "case",
            receivedQuantity: 4,
            receivedUnit: "case",
          },
        ],
      },
    });

    const result = await recordSupplierReceipts(request, {
      pool: database.pool,
    });

    expect(result).toEqual([
      expect.objectContaining({
        supplierOrderId: 50,
        locationId: 12,
        alreadyRecorded: false,
        items: [expect.objectContaining({ supplierOrderItemId: 51 })],
      }),
    ]);
    expect(database.queries.at(-1)?.sql).toBe("commit");
  });

  it("marks an already-recorded supplier order received", async () => {
    const database = makePool(async (sql) => {
      if (sql.includes("select supplier_order_id, location_id")) {
        return {
          rows: [{ supplier_order_id: "50", location_id: "12" }],
        };
      }
      if (sql.includes("update public.supplier_orders")) {
        return {
          rows: [
            {
              supplier_order_id: "50",
              location_id: "12",
              received_at: "2026-07-22T16:00:00+00:00",
            },
          ],
        };
      }
      if (sql.includes("update public.supplier_order_items")) {
        return {
          rows: [
            {
              supplier_order_item_id: "51",
              ingredient_id: "91",
              ordered_quantity: 4,
              ordered_unit: "case",
              received_quantity: 3,
              received_unit: "case",
            },
          ],
        };
      }
      return { rows: [] };
    });
    const request = supplierReceiptRequestSchema.parse({
      records: {
        locationId: 12,
        alreadyRecorded: true,
        supplierOrderId: 50,
        receivedAt: "2026-07-22T16:00:00Z",
        items: [
          {
            supplierOrderItemId: 51,
            ingredientId: 91,
            orderedQuantity: 4,
            orderedUnit: "case",
            receivedQuantity: 3,
            receivedUnit: "case",
          },
        ],
      },
    });

    const result = await recordSupplierReceipts(request, {
      pool: database.pool,
    });

    expect(result).toEqual([
      expect.objectContaining({
        supplierOrderId: 50,
        locationId: 12,
        alreadyRecorded: true,
        items: [
          expect.objectContaining({
            supplierOrderItemId: 51,
            receivedQuantity: 3,
          }),
        ],
      }),
    ]);
    expect(database.queries.some(({ sql }) => sql.includes("for update"))).toBe(
      true,
    );
    expect(database.queries.at(-1)?.sql).toBe("commit");
  });
});
