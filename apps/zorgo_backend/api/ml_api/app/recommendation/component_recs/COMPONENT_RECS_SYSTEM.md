# Component Recommendation System

This folder contains the Python component customization recommenders. Frontend clients should call the main service Express route, not the Python ML API directly.

## Flow

1. The frontend calls `POST /component-recommendations` on the main service.
2. `apps/zorgo_backend/api/main_service/src/routes/component_rec.ts` validates auth, location access, identity, `topK <= 3`, and the current item modifications.
3. The main service forwards the request to the Python ML API endpoint for the chosen model:
   - `POST /component-recommendations/32`
   - `POST /component-recommendations/128`
4. `apps/zorgo_backend/api/ml_api/app/simple_main.py` loads the saved model artifacts and calls the matching component recommender.
5. The Python recommender scores legal add/remove edits and returns only edits that increase the current satisfaction score.
6. The main service enriches returned component IDs with `components` and `item_rules` rows, then returns frontend-friendly camelCase fields.

## Python Files

- `_component_recs_common.py`
  Shared logic for both models. It parses `current_modifications`, resolves default/current component sets, applies item/rule restrictions, scores edits, filters non-positive deltas, and ranks the best edits.

- `component_recs_32.py`
  32D entry point. Uses the user/item dot product as the satisfaction score. Defaults to at most 3 recommendations.

- `component_recs_128.py`
  128D entry point. Uses the user density log-probability for the edited item embedding. Scores may be negative; rank and `delta` are the frontend-facing signals.

- `component_recs_location_1_random_orders.md`
  Manual regression sample for 5 random users and 5 random order items at `location_id = 1`.

## TypeScript Files

- `apps/zorgo_backend/api/main_service/src/routes/component_rec.ts`
  Public integration point for apps. It exposes `POST /component-recommendations`, accepts camelCase frontend payloads, clamps `topK` to 3, forwards to the ML API, and enriches response rows.

- `apps/zorgo_backend/api/main_service/src/routes/recommendations.ts`
  Separate top-item recommender route. It is useful context for auth and identity resolution patterns, but component recommendations should use `component_rec.ts`.

- `apps/zorgo_backend/api/main_service/src/server.ts`
  Mounts the authenticated route at `/component-recommendations`.

## Frontend Request

Call the main service:

```ts
await fetch(`${apiBaseUrl}/component-recommendations`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    userKey: "customer:532",
    locationId: 1,
    itemId: 8,
    model: "32d",
    topK: 3,
    currentModifications: {
      additions: [{ component_id: 29, action: "add", quantity: 1 }],
      removals: [{ component_id: 16, action: "remove", quantity: 1 }],
    },
  }),
});
```

`customerId` can be sent instead of `userKey`. The route resolves the effective recommendation identity before calling the ML API.

## First set of modifications

Always send the cart/customizer's live component state. The recommender scores the next best edit relative to those already-made changes.

Accepted shapes include:

- `additions`, `added_components`, `addedComponentIds`
- `removals`, `removed_components`, `removedComponentIds`
- `components`, `selections`, `current_modifications`, `modifications`

Each object can use `component_id`, `componentId`, or `id`, plus optional `action`, `quantity`, `rule_id`, and `upcharge_price`.

## Frontend Response

The main service returns:

```ts
{
  ok: true,
  model: "32d",
  locationId: 1,
  itemId: 8,
  topK: 3,
  recommendations: [
    {
      rank: 1,
      action: "add",
      quantity: 1,
      score: 14.44,
      delta: 2.5,
      currentScore: 11.94,
      baseItemScore: 4.8,
      ruleId: 73,
      optionId: 792,
      groupName: "Protein",
      upchargePrice: 200,
      component: { id: 3, name: "Carnitas" },
      rule: { rule_id: 73, group_name: "Protein" }
    }
  ],
  metadata: { requestedUserKey: "customer:532" }
}
```

Use `rank`, `action`, `component.name`, `delta`, and pricing/rule fields to render suggestions. Apply a recommendation only after user confirmation, then request recommendations again with the updated `currentModifications`.

## Scoring Notes

- The system returns at most 3 recommendations.
- Recommendations with `delta <= 0` are omitted.
- 32D scores are dot products, so larger is better.
- 128D scores are density log-probabilities, so values can be negative; larger and less negative is better.
- `currentScore` includes the modifications already present in the request.
- `baseItemScore` is the unmodified item score and is mainly useful for debugging.
