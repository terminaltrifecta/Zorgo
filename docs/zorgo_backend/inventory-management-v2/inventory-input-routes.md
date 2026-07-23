# Inventory Input Routes

## Purpose

Restaurants provide three kinds of timestamped inventory evidence:

1. Component preparations record when a location makes a component.
2. Supplier receipts record ingredients received from a supplier delivery. A supplier receipt is not a customer order.
3. Inventory observations record an ingredient quantity on hand. An observation may occur at any time and does not have to coincide with a supplier receipt.

This document specifies the backend ingestion contract. The UX that collects these inputs will be implemented separately.

## Architecture

The implementation follows the existing recommendation-service structure:

- `packages/zorgo/backend/inventory_management.ts` owns reusable validation schemas and database-write functions.
- `apps/zorgo_backend/services/main_service/src/routes/inventory-inputs.ts` owns the authenticated Hono HTTP routes and location authorization.
- `apps/zorgo_backend/services/main_service/src/server.ts` mounts the protected route group.

Unlike recommendations, these inputs do not require a Python ML API endpoint. They are database evidence that later inventory-management processes will consume.

The `component_preparation` additive table has already been installed in Supabase. These routes do not create or modify database schema.

## Endpoints

All endpoints are protected by the main service's gateway-auth middleware:

- `POST /inventory-inputs/component-preparations`
- `POST /inventory-inputs/supplier-receipts`
- `POST /inventory-inputs/inventory-observations`

Every body uses a `records` property. `records` may be one record or a non-empty array of records. Responses always return an array in `{ "data": [...] }`, including when the request supplied one record. A request may contain at most 500 records; each supplier receipt may contain at most 500 line items.

The authenticated credential must contain every submitted `locationId` in its `locationIds` claim. If any record refers to an inaccessible location, the route rejects the complete request before starting a database transaction.

## Transaction behavior

Each HTTP request is all-or-nothing. The backend acquires one PostgreSQL connection from `getBackendPostgresPool()` and sends the following commands directly to the Supabase PostgreSQL database:

1. `BEGIN`
2. All inserts, updates, and verification queries for the request
3. `COMMIT` if all operations succeed, or `ROLLBACK` if any operation fails

The SQL is not staged on the application server and uploaded later. Uncommitted changes exist temporarily inside a transaction on the Supabase database server and are not visible to other database connections. After `COMMIT`, all changes become visible together. After `ROLLBACK`, none of the request's changes remain.

The main-service deployment therefore requires a working `DATABASE_URL` for the Supabase PostgreSQL database. Direct PostgreSQL connections use a privileged database role and bypass row-level security, so the route-level location checks are mandatory. All values are sent as parameterized query arguments.

Schema deployment is separate from runtime transactions. Database DDL should remain in version-controlled migrations and be applied with the Supabase CLI or SQL Editor. The runtime routes perform only data inserts, updates, locks, and reads.

## Component preparations

Example single record:

```json
{
  "records": {
    "locationId": 12,
    "componentId": 345,
    "preparedAt": "2026-07-22T15:30:00Z",
    "amountPrepared": 20,
    "unit": "unit",
    "source": "manual",
    "notes": "Morning preparation"
  }
}
```

`preparedAt` is the time the component was made, while the database's `created_at` is the time the event was recorded. `amountPrepared` must be positive. `source` defaults to `manual`.

The route records preparation evidence only. It does not immediately run a Bayesian update or require the restaurant to enumerate ingredient depletion.

## Supplier receipts

A supplier-receipt record contains one supplier-order header and zero or more line-item updates. New receipts require at least one line item.

Example new supplier receipt:

```json
{
  "records": {
    "locationId": 12,
    "alreadyRecorded": false,
    "supplierId": 8,
    "orderedAt": "2026-07-20T18:00:00Z",
    "receivedAt": "2026-07-22T16:00:00Z",
    "source": "manual",
    "items": [
      {
        "ingredientId": 91,
        "orderedQuantity": 4,
        "orderedUnit": "case",
        "receivedQuantity": 4,
        "receivedUnit": "case"
      }
    ]
  }
}
```

### `alreadyRecorded`

`alreadyRecorded` defaults to `false`. All callers must use `false` for now.

- When `false`, the backend creates a supplier order with status `received`, then creates its line items. `supplierOrderId` must be omitted.
- When `true`, the backend requires `supplierOrderId`, locks and loads that existing supplier order, verifies that its stored `location_id` matches the submitted `locationId`, and marks it received.

The `true` branch is implemented for future use even though current callers always use `false`. The flag selects create-versus-update behavior; it does not replace server-side authorization or stored-location verification because request data is untrusted.

For an already-recorded order:

- A line with `supplierOrderItemId` updates that existing line after verifying it belongs to the supplier order.
- A line without `supplierOrderItemId` creates a new line.
- Existing database lines omitted from the request remain unchanged.
- An empty `items` array is permitted when only the header needs to be marked received.

If `receivedAt` is omitted, the backend uses the current server time. Header and line-item changes share the request transaction.

## Inventory observations

Example batch:

```json
{
  "records": [
    {
      "locationId": 12,
      "ingredientId": 91,
      "observedAt": "2026-07-22T16:05:00Z",
      "quantityOnHand": 2.5,
      "unit": "case",
      "confidence": "medium",
      "source": "manual"
    },
    {
      "locationId": 12,
      "ingredientId": 104,
      "observedAt": "2026-07-22T16:07:00Z",
      "quantityOnHand": 18,
      "unit": "lb",
      "confidence": "high"
    }
  ]
}
```

`quantityOnHand` must be non-negative, and `confidence` must be `low`, `medium`, or `high`. `source` defaults to `manual`. Observations remain independent of supplier receipts even when their timestamps happen to be close.

## Downstream processing

Successful ingestion only persists evidence. It does not determine which inventory intervals need Bayesian updates, mutate posterior relationship tables, or update covariance matrices. Those operations should claim and process the stored evidence separately, preserving the separation between restaurant input, mathematical updates, and future UX decisions.
