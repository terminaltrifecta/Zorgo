import { zValidator } from "@hono/zod-validator";
import {
  componentPreparationRequestSchema,
  inventoryObservationRequestSchema,
  InventoryManagementInputError,
  recordComponentPreparations,
  recordInventoryObservations,
  recordSupplierReceipts,
  supplierReceiptRequestSchema,
} from "@zorgo/backend";
import { Hono } from "hono";

import type { AppContext, AppEnv } from "../middleware/auth";

const app = new Hono<AppEnv>();

function normalizeRecords<T>(records: T | T[]): T[] {
  return Array.isArray(records) ? records : [records];
}

function unauthorizedLocation(
  permittedLocationIds: number[],
  records: Array<{ locationId: number }>,
): number | undefined {
  return records.find(
    (record) => !permittedLocationIds.includes(record.locationId),
  )?.locationId;
}

function inventoryInputErrorResponse(c: AppContext, error: unknown) {
  if (!(error instanceof InventoryManagementInputError)) throw error;

  if (error.statusCode === 400) return c.json({ error: error.message }, 400);
  if (error.statusCode === 404) return c.json({ error: error.message }, 404);
  return c.json({ error: error.message }, 409);
}

app.post(
  "/component-preparations",
  zValidator("json", componentPreparationRequestSchema),
  async (c) => {
    const request = c.req.valid("json");
    const auth = c.get("auth");
    if (!auth) return c.json({ error: "Authentication context missing" }, 401);

    const inaccessibleLocationId = unauthorizedLocation(
      auth.locationIds,
      normalizeRecords(request.records),
    );
    if (inaccessibleLocationId !== undefined) {
      return c.json(
        {
          error: `Location ${inaccessibleLocationId} is not accessible for this credential`,
        },
        403,
      );
    }

    try {
      const data = await recordComponentPreparations(request);
      return c.json({ data }, 201);
    } catch (error) {
      return inventoryInputErrorResponse(c, error);
    }
  },
);

app.post(
  "/supplier-receipts",
  zValidator("json", supplierReceiptRequestSchema),
  async (c) => {
    const request = c.req.valid("json");
    const auth = c.get("auth");
    if (!auth) return c.json({ error: "Authentication context missing" }, 401);

    const inaccessibleLocationId = unauthorizedLocation(
      auth.locationIds,
      normalizeRecords(request.records),
    );
    if (inaccessibleLocationId !== undefined) {
      return c.json(
        {
          error: `Location ${inaccessibleLocationId} is not accessible for this credential`,
        },
        403,
      );
    }

    try {
      const data = await recordSupplierReceipts(request);
      return c.json({ data }, 200);
    } catch (error) {
      return inventoryInputErrorResponse(c, error);
    }
  },
);

app.post(
  "/inventory-observations",
  zValidator("json", inventoryObservationRequestSchema),
  async (c) => {
    const request = c.req.valid("json");
    const auth = c.get("auth");
    if (!auth) return c.json({ error: "Authentication context missing" }, 401);

    const inaccessibleLocationId = unauthorizedLocation(
      auth.locationIds,
      normalizeRecords(request.records),
    );
    if (inaccessibleLocationId !== undefined) {
      return c.json(
        {
          error: `Location ${inaccessibleLocationId} is not accessible for this credential`,
        },
        403,
      );
    }

    try {
      const data = await recordInventoryObservations(request);
      return c.json({ data }, 201);
    } catch (error) {
      return inventoryInputErrorResponse(c, error);
    }
  },
);

export default app;
