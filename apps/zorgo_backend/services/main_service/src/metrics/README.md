# Metrics System (Dynamic, Schema-Validated)

This module serves metrics through a single dynamic route (`POST /metrics`) and dispatches by `metricId`. You add features by extending the schema and registering a handler, not by adding new routes.

## What runs where

- Route validation and dispatch: `src/routes/metrics.ts`
- Input contract (source of truth): `packages/zorgo/universal/schemas.ts` (`MetricRequestSchema`)
- Metric registry: `src/metrics/dispatcher.ts`
- Query implementations: `src/metrics/queries/*`

## Request contract

The route expects:

```json
{
  "request": {
    "metricId": "system_errors_count",
    "franchiseId": 1,
    "locationId": [101, 102],
    "startDate": "2026-03-01T00:00:00.000Z",
    "endDate": "2026-03-08T00:00:00.000Z",
    "groupSize": "day",
    "comparison": "none",
    "timezone": "UTC"
  },
  "windowWidth": 1440
}
```

Validation is done with `MetricRequestSchema.safeParse(...)`.

- Invalid payload: `400` with flattened Zod errors.
- Valid payload: dispatched by `metricId` to one handler.

Route behavior note:
- `windowWidth` and `groupSize` can be provided at top-level.
- `comparison` and `timezone` are currently read from `request`.

## Inputs (Zod source of truth)

| Field | Type | Required | Default | Notes |
|---|---|---|---|---|
| `metricId` | `"system_errors_count"` | yes | - | Extend `MetricIdSchema` to add new metric IDs. |
| `franchiseId` | `string \| number` | yes | - | Coerce to expected DB type in handler. |
| `locationId` | `(string \| number)[]` | no | `undefined` | Optional filter scope. |
| `startDate` | ISO datetime string | yes | - | Use UTC ISO strings. |
| `endDate` | ISO datetime string | yes | - | Use UTC ISO strings. |
| `windowWidth` | `number` | no | `1920` | UI context; not required for query logic. |
| `groupSize` | `"hour" \| "day" \| "week" \| "month"` | no | `"day"` | Bucket granularity. |
| `comparison` | `"none" \| "previous_period"` | no | `"none"` | Reserved for comparative responses. |
| `timezone` | `string` | no | `"UTC"` | Use when period boundaries need timezone semantics. |
| `page` | `number` | no | `1` | Page number for paginated table metrics (e.g. `system_errors_list`). |
| `pageSize` | `number` | no | `50` | Rows per page (min 1, max 500). |

## Response contract

Every successful response is validated with `MetricResponseSchema` before being sent. The shape is a normalized envelope: `metricId`, `meta`, and `result` (discriminated by `result.kind`).

### 200 OK — envelope shape

| Field | Type | Description |
|-------|------|-------------|
| `metricId` | `MetricId` | Metric that was executed. |
| `meta` | `{ startDate, endDate, groupSize }` | Request window used for the query. |
| `result` | see below | Payload; branch in code on `result.kind`. |
| `comparison` | optional | Present when `comparison: "previous_period"` was requested. |

**Result kinds**

- **`timeseries`** — ordered bucket/value pairs for charts.  
  `result.points`: `Array<{ bucket: string, value: number }>`.  
  `bucket` is an ISO datetime string; `value` is the aggregate for that bucket.

- **`multi_timeseries`** — multiple named series (e.g. one per device).  
  `result.series`: `Array<{ seriesId: string, label: string, meta?: Record<string, unknown>, points: Array<{ bucket: string, value: number }> }>`.  
  Use for device health or any metric that returns several time series in one response.

- **`table`** — column definitions plus rows for lists/tables.  
  `result.columns`: `Array<{ key, label, dataType? }>`.  
  `result.rows`: `Array<MetricValue[]>` (each row is an array of values in column order).  
  `result.totalRows`: optional number; when present, use with `page`/`pageSize` for pagination.

- **`scalar`** — single value.  
  `result.value`: number | string | boolean | null.  
  `result.unit`: optional string (e.g. `"count"`, `"%"`).

**Example: timeseries (`system_errors_count`)**

```json
{
  "metricId": "system_errors_count",
  "meta": {
    "startDate": "2026-03-01T00:00:00.000Z",
    "endDate": "2026-03-08T00:00:00.000Z",
    "groupSize": "day"
  },
  "result": {
    "kind": "timeseries",
    "points": [
      { "bucket": "2026-03-01T00:00:00.000Z", "value": 12 },
      { "bucket": "2026-03-02T00:00:00.000Z", "value": 9 }
    ]
  }
}
```

**Example: table (hypothetical)**

```json
{
  "metricId": "items_sold",
  "meta": { "startDate": "...", "endDate": "...", "groupSize": "day" },
  "result": {
    "kind": "table",
    "columns": [
      { "key": "name", "label": "Item", "dataType": "string" },
      { "key": "revenue", "label": "Revenue", "dataType": "currency" },
      { "key": "qty", "label": "Quantity", "dataType": "integer" }
    ],
    "rows": [
      ["Pizza", 4500, 18],
      ["Salad", 1200, 24]
    ]
  }
}
```

**How the frontend should consume**

Branch once on `result.kind`: use `timeseries` for charts, `table` for lists/tables, `scalar` for single-value displays. Use `meta` for axis labels and window context. Do not rely on metric-specific response shapes.

### 400 Bad Request

Returned when `MetricRequestSchema` validation fails.

```json
{
  "error": "Invalid request",
  "details": {
    "formErrors": [],
    "fieldErrors": { "metricId": ["Invalid enum value. Expected 'system_errors_count'"] }
  }
}
```

### 500 Internal Server Error

Returned when the handler throws or when `MetricResponseSchema` validation fails (malformed handler output).

```json
{
  "error": "Failed to fetch metrics"
}
```

## Developer-only metrics

Some metric IDs are gated: the route checks `DEVELOPER_METRIC_IDS` (in `packages/zorgo/universal/constants.ts`). If the requested `metricId` is in that set:

1. The request must include `Authorization: Bearer <token>` (Supabase JWT).
2. The route validates the token and reads the user's email.
3. The email must be in `DEVELOPER_EMAILS`; otherwise the route returns `403` with a JSON error.

Non-developer metrics are unchanged: no auth is required. The frontend should send the auth header for all metric requests so developer metrics work when the user is a developer.

## How dispatch works

1. Route validates request with Zod.
2. If `metricId` is in `DEVELOPER_METRIC_IDS`, require valid JWT and developer email; on failure, return 403.
3. Route resolves handler from `metricsDispatcher[metricId]`.
4. Handler runs and returns a `MetricResponse` (normalized envelope).
5. Route validates the response with `MetricResponseSchema`; on failure, return 500.
6. Valid response is sent as JSON.

Handler signature:

```ts
type MetricHandler = (
  params: InteractionsMetricRequest,
  pool: Pool
) => Promise<MetricResponse>;
```

## Add a new metric (developer checklist)

1. Extend `MetricIdSchema` in `packages/zorgo/universal/schemas.ts`.
2. Create a query file in `src/metrics/queries/` (one metric handler per file).
3. Export/register handler in `src/metrics/dispatcher.ts`.
4. Ensure SQL is parameterized (`$1`, `$2`, ...), never string-concatenate user input.
5. Send a test request to `POST /metrics` and verify:
   - schema passes
   - output shape is stable
   - empty ranges return deterministic output

Minimal handler pattern (timeseries):

```ts
export const getMyMetric: MetricHandler = async (params, pool) => {
  const query = `
    SELECT date_trunc($1::text, timestamp) AS bucket, count(*)::int AS count
    FROM interactions
    WHERE project_id = $2
      AND timestamp >= $3::timestamptz
      AND timestamp <= $4::timestamptz
    GROUP BY bucket
    ORDER BY bucket;
  `;
  const values = [params.groupSize, String(params.franchiseId), params.startDate, params.endDate];
  const result = await pool.query<{ bucket: Date; count: number }>(query, values);
  const points = result.rows.map((row) => ({
    bucket: typeof row.bucket === "string" ? row.bucket : row.bucket.toISOString(),
    value: row.count,
  }));
  return {
    metricId: "my_metric_id",
    meta: { startDate: params.startDate, endDate: params.endDate, groupSize: params.groupSize },
    result: { kind: "timeseries", points },
  };
};
```

For `table` or `scalar` result kinds, return the same envelope with `result.kind` and the corresponding `columns`/`rows` or `value`/`unit` fields (see `MetricResultSchema` in `packages/zorgo/universal/schemas.ts`).

## Best practices

- Keep handlers single-purpose: one metric per file.
- Keep validation in Zod; keep business logic in handlers.
- Use explicit, stable metric IDs (snake_case).
- Use consistent date filtering semantics (`>= startDate`, `<= endDate`).
- Return predictable output shapes; avoid per-request shape drift.
- Fail fast on invalid input (already handled in route with Zod).

## Scaling beyond interactions

The system is not tied to the `interactions` table. To add metrics for `orders` (or other sources), keep the same contract and add new handlers that query the target tables.

Recommended organization as features grow:

- `src/metrics/queries/interactions/*`
- `src/metrics/queries/orders/*`
- `src/metrics/queries/shared/*` (optional common SQL helpers)

Keep all metrics discoverable via `MetricIdSchema` + `metricsDispatcher` as the single registry.
