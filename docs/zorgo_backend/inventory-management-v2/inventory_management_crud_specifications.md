# Inventory Management CRUD Specifications

## Purpose

This document is the UX integration contract for restaurant-provided inventory inputs:

1. Component preparations
2. Supplier receipts
3. Inventory observations

It describes the operations currently available, the request and response shapes, correction behavior, error handling, and the additional backend work required before a UX can offer complete history management.

The collection UX may prompt for these inputs whenever appropriate. Inventory observations are independent measurements and do not have to occur during a supplier receipt.

## Implementation status

The current API is primarily an ingestion API, not a complete CRUD API.

| Input type            | Create      | Read/list       | Update                                    | Hard delete   |
| --------------------- | ----------- | --------------- | ----------------------------------------- | ------------- |
| Component preparation | Implemented | Not implemented | Not implemented                           | Not supported |
| Supplier receipt      | Implemented | Not implemented | Existing-order receipt update implemented | Not supported |
| Inventory observation | Implemented | Not implemented | Not implemented                           | Not supported |

UX developers may build submission flows against the implemented operations. Submission-history, correction, and deletion interfaces must wait until the corresponding backend and schema work described below is implemented.

## Base route and authentication

The protected route group is:

```text
/inventory-inputs
```

The gateway authenticates the caller and provides the main service with its permitted location IDs. A request is accepted only when every submitted `locationId` is present in that authenticated location list.

UX clients must use the project's normal authenticated API client. They must not construct the internal `x-zorgo-auth-context` or `x-zorgo-auth-sig` headers themselves.

Authorization behavior:

| Situation                              |                            Status |
| -------------------------------------- | --------------------------------: |
| Authentication context is missing      |                             `401` |
| Any submitted location is inaccessible |                             `403` |
| Request is valid and authorized        | Operation-specific success status |

For a batch containing multiple locations, one inaccessible location rejects the complete batch.

## Common write contract

All three write endpoints use the following envelope:

```json
{
  "records": {}
}
```

`records` accepts either one record or a non-empty array:

```json
{
  "records": [{}, {}]
}
```

Responses always contain an array, including for a single-record request:

```json
{
  "data": [{}]
}
```

Limits:

- Maximum records per request: `500`
- Maximum line items per supplier receipt: `500`
- Empty top-level batches are rejected.

### Transaction behavior

Every HTTP request is all-or-nothing. The backend opens one transaction in the Supabase PostgreSQL database, processes every record, and then commits or rolls back the complete request.

- If all records succeed, all become visible together.
- If any record fails, none of the records remain in the database.
- Supplier-order headers and their line items are committed together.

UX clients must treat a non-success response as a failure of the complete submitted batch.

### Timestamps

Client-supplied timestamps must be ISO 8601 strings with a UTC indicator or explicit offset.

Valid examples:

```text
2026-07-22T16:00:00Z
2026-07-22T09:00:00-07:00
```

The event timestamp describes when the real-world event occurred. Database `createdAt` timestamps describe when the input was recorded.

### Units

The current endpoints require non-empty unit strings but do not perform unit conversion or verify compatibility with the location's metric or imperial preference.

Until conversion support is added, the UX must submit the unit selected or displayed to the user without silently converting it. Unit values should match the location-specific unit names already configured for the relevant ingredient or component.

Canonical location units remain:

- Metric: `g`, `ml`, and `unit`
- Imperial: `oz`, `fl_oz`, and `unit`

Natural units such as `case`, `bag`, or `lb` may be submitted when the corresponding location-specific conversion is configured. The UI may display `ml` as `mL` and `fl_oz` as `fl oz`, but stored canonical tokens use `ml` and `fl_oz`.

## Component preparations

### Create — implemented

```text
POST /inventory-inputs/component-preparations
```

Success status: `201 Created`

#### Request fields

| Field            | Type             | Required | Rules                                  |
| ---------------- | ---------------- | -------- | -------------------------------------- |
| `locationId`     | positive integer | Yes      | Must be authorized for the caller      |
| `componentId`    | positive integer | Yes      | Must identify an existing component    |
| `preparedAt`     | timestamp string | Yes      | ISO 8601 with offset                   |
| `amountPrepared` | number           | Yes      | Must be greater than zero              |
| `unit`           | string           | Yes      | Trimmed, 1–100 characters              |
| `source`         | string           | No       | Defaults to `manual`; 1–100 characters |
| `notes`          | string or `null` | No       | Maximum 2,000 characters               |

#### Example request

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

#### Example response

```json
{
  "data": [
    {
      "componentPreparationEventId": 802,
      "locationId": 12,
      "componentId": 345,
      "preparedAt": "2026-07-22 15:30:00+00",
      "amountPrepared": 20,
      "unit": "unit",
      "source": "manual",
      "notes": "Morning preparation",
      "createdAt": "2026-07-22 15:35:12+00"
    }
  ]
}
```

Recording preparation evidence does not immediately run a Bayesian update and does not require the restaurant to enumerate the ingredients consumed.

### Read/list — required, not implemented

Proposed endpoint:

```text
GET /inventory-inputs/component-preparations
```

Proposed query parameters:

| Parameter     | Required | Purpose                                     |
| ------------- | -------- | ------------------------------------------- |
| `locationId`  | Yes      | Location scope and authorization            |
| `componentId` | No       | Filter by component                         |
| `from`        | No       | Inclusive event-time lower bound            |
| `to`          | No       | Exclusive event-time upper bound            |
| `limit`       | No       | Page size, default `50`, maximum `100`      |
| `cursor`      | No       | Opaque cursor returned by the previous page |

Results should be ordered by `preparedAt` descending, then by `componentPreparationEventId` descending. The proposed response is:

```json
{
  "data": [],
  "nextCursor": null
}
```

### Update/correction — required, not implemented

A correction must not silently rewrite evidence that may already have contributed to an inventory update. Before enabling edits, the backend must define whether processed events are versioned, reversed, or cause affected inventory intervals to be recomputed.

Recommended future endpoint:

```text
POST /inventory-inputs/component-preparations/:eventId/corrections
```

The correction should preserve the original event and record the replacement values and correction reason. A direct unrestricted `PATCH` is not recommended.

### Delete — not supported

UX must not offer hard deletion. An erroneous preparation should use the future correction or void workflow so the audit history remains reproducible.

## Supplier receipts

### Create or mark received — implemented

```text
POST /inventory-inputs/supplier-receipts
```

Success status: `200 OK`

#### Header fields

| Field             | Type                       | Required    | Rules                                                        |
| ----------------- | -------------------------- | ----------- | ------------------------------------------------------------ |
| `locationId`      | positive integer           | Yes         | Must be authorized for the caller                            |
| `alreadyRecorded` | boolean                    | No          | Defaults to `false`; current callers must always use `false` |
| `supplierOrderId` | positive integer           | Conditional | Required only when `alreadyRecorded` is `true`               |
| `supplierId`      | positive integer or `null` | No          | Existing supplier, when known                                |
| `orderedAt`       | timestamp or `null`        | No          | When the supplier order was placed                           |
| `receivedAt`      | timestamp                  | No          | Defaults to the server's current time                        |
| `invoiceId`       | positive integer or `null` | No          | No database foreign key exists yet                           |
| `source`          | string                     | No          | Defaults to `manual`                                         |
| `items`           | array                      | Conditional | At least one for a new receipt; maximum `500`                |

#### Line-item fields

| Field                 | Type                          | Required    | Rules                                |
| --------------------- | ----------------------------- | ----------- | ------------------------------------ |
| `supplierOrderItemId` | positive integer              | Conditional | Only for updating an existing line   |
| `ingredientId`        | positive integer              | Yes         | Must identify an existing ingredient |
| `orderedQuantity`     | non-negative number or `null` | No          | Original ordered quantity            |
| `orderedUnit`         | string or `null`              | No          | Original ordered unit                |
| `receivedQuantity`    | non-negative number           | Yes         | Quantity actually received           |
| `receivedUnit`        | string                        | Yes         | Unit for the received quantity       |

#### New receipt example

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

#### Example response

```json
{
  "data": [
    {
      "supplierOrderId": 450,
      "locationId": 12,
      "alreadyRecorded": false,
      "receivedAt": "2026-07-22 16:00:00+00",
      "items": [
        {
          "supplierOrderItemId": 900,
          "ingredientId": 91,
          "orderedQuantity": 4,
          "orderedUnit": "case",
          "receivedQuantity": 4,
          "receivedUnit": "case"
        }
      ]
    }
  ]
}
```

### `alreadyRecorded` behavior

All current UX callers must use `alreadyRecorded: false` or omit the field and receive its `false` default.

The `true` path is implemented for future use:

- `supplierOrderId` becomes required.
- The backend locks the stored supplier order.
- The stored order must belong to the submitted location.
- The order is marked `received`.
- A line containing `supplierOrderItemId` updates that line after confirming it belongs to the order.
- A line without `supplierOrderItemId` is inserted.
- Existing lines omitted from the request remain unchanged.
- An empty `items` array is permitted when only the existing header is being marked received.

### Read/list — required, not implemented

Proposed endpoints:

```text
GET /inventory-inputs/supplier-receipts
GET /inventory-inputs/supplier-receipts/:supplierOrderId
```

The list endpoint should support `locationId`, `supplierId`, `from`, `to`, `limit`, and `cursor`. Detail responses should include the header and all line items.

### Update/correction — partially implemented

The implemented `alreadyRecorded: true` path supports marking an existing order received and updating explicitly identified lines. It is not a general-purpose edit endpoint.

Received supplier orders are historical evidence. After receipt, later corrections should preserve the prior values or mark affected inventory intervals for recomputation. A dedicated correction workflow is required before the UX offers unrestricted editing.

### Delete — not supported

UX must not hard-delete a received supplier order. Future cancellation or correction behavior should retain the original receipt and record why it was invalidated.

## Inventory observations

### Create — implemented

```text
POST /inventory-inputs/inventory-observations
```

Success status: `201 Created`

#### Request fields

| Field            | Type                | Required | Rules                                |
| ---------------- | ------------------- | -------- | ------------------------------------ |
| `locationId`     | positive integer    | Yes      | Must be authorized for the caller    |
| `ingredientId`   | positive integer    | Yes      | Must identify an existing ingredient |
| `observedAt`     | timestamp           | Yes      | Time the quantity was observed       |
| `quantityOnHand` | non-negative number | Yes      | Zero is permitted                    |
| `unit`           | string              | Yes      | Trimmed, 1–100 characters            |
| `confidence`     | enum                | Yes      | `low`, `medium`, or `high`           |
| `source`         | string              | No       | Defaults to `manual`                 |

#### Example request

```json
{
  "records": {
    "locationId": 12,
    "ingredientId": 91,
    "observedAt": "2026-07-22T16:05:00Z",
    "quantityOnHand": 2.5,
    "unit": "case",
    "confidence": "medium",
    "source": "manual"
  }
}
```

#### Example response

```json
{
  "data": [
    {
      "inventoryObservationId": 220,
      "locationId": 12,
      "ingredientId": 91,
      "observedAt": "2026-07-22 16:05:00+00",
      "quantityOnHand": 2.5,
      "unit": "case",
      "confidence": "medium",
      "source": "manual",
      "createdAt": "2026-07-22 16:06:10+00"
    }
  ]
}
```

### Read/list — required, not implemented

Proposed endpoints:

```text
GET /inventory-inputs/inventory-observations
GET /inventory-inputs/inventory-observations/:inventoryObservationId
```

The list endpoint should support `locationId`, `ingredientId`, `from`, `to`, `limit`, and `cursor`. Results should be ordered by `observedAt` descending, then by `inventoryObservationId` descending.

### Update/correction — required, not implemented

Inventory observations may need correction, but edits can invalidate previously calculated inventory intervals. Before enabling corrections, the backend must connect them to the update ledger and recompute or invalidate affected Bayesian updates.

Recommended future endpoint:

```text
POST /inventory-inputs/inventory-observations/:inventoryObservationId/corrections
```

The correction should preserve the original observation, record the corrected value and reason, and trigger downstream reprocessing. A direct unrestricted `PATCH` is not recommended.

### Delete — not supported

UX must not offer hard deletion. Invalid observations should use the future correction or void workflow.

## Validation and error responses

Known response statuses:

| Status | Meaning                                                                               | UX behavior                                               |
| -----: | ------------------------------------------------------------------------------------- | --------------------------------------------------------- |
|  `200` | Supplier receipt request committed                                                    | Show success and use returned IDs                         |
|  `201` | Preparation or observation request committed                                          | Show success and use returned IDs                         |
|  `400` | Invalid request shape or field value                                                  | Preserve input and show field-level errors when available |
|  `401` | Authentication context missing                                                        | Reauthenticate or restore the session                     |
|  `403` | Caller cannot access a submitted location                                             | Do not retry without changing credentials or location     |
|  `404` | Existing supplier order or line was not found                                         | Refresh supplier-order state before retrying              |
|  `409` | Existing supplier order belongs to another location or conflicts with submitted state | Stop and refresh; do not automatically retry              |
|  `500` | Unexpected database or server failure                                                 | Preserve input and offer a cautious retry                 |

Known application errors use:

```json
{
  "error": "Human-readable message"
}
```

Request-schema errors are returned by the shared Hono/Zod validation layer and may have a different structured body. UX code should primarily branch on the HTTP status until one common error envelope is implemented.

## Duplicate submissions and retries

The current routes do not accept an idempotency key.

Consequences:

- Repeating a component-preparation request can create a duplicate event.
- Repeating a new supplier receipt with `alreadyRecorded: false` can create a duplicate supplier order.
- Repeating an inventory observation may fail if the database unique constraint on location, ingredient, and timestamp detects it, but UX must not rely on that as general idempotency.
- A network timeout can leave the client uncertain whether the transaction committed.

Current UX guidance:

1. Disable the submission action while a request is pending.
2. Do not automatically retry a timed-out write.
3. Preserve the user's form values.
4. Show an indeterminate-result message and, once read endpoints exist, refresh history before resubmitting.

Recommended backend refinement before production retry support:

- Add a client-generated `submissionId` UUID to each logical record.
- Add a location-scoped unique constraint for that identifier.
- Return the original result when the same identifier is submitted again.

## UX readiness checklist

Submission UX may proceed when it can:

- Use an authenticated API client.
- Select only locations available to the credential.
- Submit ISO 8601 event timestamps.
- Submit valid location-specific units.
- Handle complete-batch rollback.
- Retain form state after failures.
- Treat `alreadyRecorded` as `false` for all current supplier-receipt submissions.

History-management UX must wait for:

- Read/list endpoints with pagination and filters.
- A correction/void data model that preserves historical evidence.
- Reprocessing rules for corrected evidence.
- Idempotency support for safe retries.
- A normalized error-response envelope.

Hard-delete controls should not be added for historical inventory evidence.
