# Food Recommendation System Guide

This is a practical guide for using Zorgo's food recommendation system as it exists in this repo.

It covers:

- how the recommendation pipeline is structured
- how to build the underlying food/item vectors
- how to train the 32D and 128D recommendation models
- how to publish vectors for serving
- how to request recommendations from backend and frontend code
- how to keep the system up to date with the automatic per-order and daily updaters

## What The System Does

At a high level, the recommendation system has two layers:

1. Foodspace layer

   - Components and items are embedded into an ingredient-based "foodspace".
   - These vectors are stored on the `components` and `items` tables as JSONB.

2. Userspace layer
   - A recommendation model maps foodspace vectors into a learned latent userspace.
   - Users are also embedded into that same userspace.
   - The model scores items for a user and returns ranked recommendations.

There are currently two model families:

- `32D`

  - lighter-weight recommender
  - supports top-item ranking

- `128D`
  - richer recommender
  - supports top-item ranking and discover-style sampling with probabilities

## Main Pieces

Important files:

- Foodspace vector generation

  - `apps/zorgo_backend/lib/food_recommendation_service/embed_current_item_components_foodspace.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/listener_functions.py`

- Shared recommendation model logic

  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_common.py`

- 32D model

  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/model_definition_and_training_32.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/run_saved_model_32.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/populate_vector_database_32.py`

- 128D model

  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/model_definition_and_training_128.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/run_saved_model_128.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/populate_vector_database_128.py`

- Automatic updating

  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/auto_updating_user_embeddings_32.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/auto_updating_food_embeddings_32.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_user_embeddings_128.py`
  - `apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_food_embeddings_128.py`

- Backend request path

  - `apps/zorgo_backend/api/main_service/src/routes/recommendations.ts`
  - `packages/zorgo/backend/recommendation.ts`
  - `apps/zorgo_backend/api/ml_api/app/simple_main.py`

- Frontend service wrapper
  - `packages/website-core/src/services/recommendationService.ts`
  - `packages/zorgo/backend/recommendation.ts`

## How Requests Flow

The request path looks like this:

1. Frontend calls `POST /recommendations`.
2. Main service validates the request and forwards it to the Python ML API.
3. The Python ML API scores concrete `item_id` recommendations and returns lean ranking data.
4. Main service enriches those `item_id`s into the frontend-facing recommendation shape and passes them back to the client.

The main service uses these environment variables to find the Python ML API:

- `PYTHON_ML_API_URL`
- `RECOMMENDATION_SERVICE_URL`
- `PYTHON_ML_RECOMMENDATIONS_PATH`

If none are set, it defaults to `http://localhost:8000/recommendations`.

## Recommendation Request Format

Shared request shape:

```ts
type RecommendationStrategy = "top_items" | "discover";

interface RecommendationRequest {
  userKey: string;
  locationId: number;
  topK?: number;
  strategy?: RecommendationStrategy;
  sampleSize?: number;
  seed?: number;
}
```

Important notes:

- `userKey` must be stable.
- `locationId` is the restaurant location scope used by the recommender service.
- `topK` is capped by the backend ($\max K = 5$)
- The current serving path only supports `top_items` on the 32D recommender.

### What should `userKey` look like?

The training pipeline derives keys from order history using this priority:

- `customer:<customer_id>`
- `phone:<phone_number>`
- `location:<location_id>`
- fallback to order-based identifiers

So in practice, the best `userKey` values are things like:

- `customer:123`
- `phone:15551234567`

TL;DR: try your best to use the `userKey` since it should exist.

## Step 1: Build Foodspace Vectors

Before you train either recommendation model, make sure item and component foodspace vectors exist on the database tables.

Run:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/embed_current_item_components_foodspace.py
```

What this does:

- ensures `item_foodspace_vector` exists on `items`
- ensures `component_foodspace_vector` exists on `components`
- computes current foodspace vectors from the latest menu composition data
- writes those vectors back into Supabase

This script is the normal "build the current foodspace" step.

### Optional: Keep foodspace vectors fresh for new items/components

If new menu items and components are created regularly, you can run the listener:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/listener_functions.py
```

That listener polls for newly created items/components and populates their foodspace vectors automatically.

## Step 2: Train A Recommendation Model

After foodspace vectors are in place, train either the 32D or 128D model.

### Train 32D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/model_definition_and_training_32.py \
  --output-path apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/userspace_32d_weights.pt
```

### Train 128D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/model_definition_and_training_128.py \
  --output-path apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/userspace_128d_weights.pt
```

The training scripts:

- pull current item/component foodspace vectors from Supabase
- pull historical order data
- build user, item, and component training weights
- train a checkpoint file
- optionally write a JSON training summary next to the checkpoint

### Which model should I use?

Use `128D` when we have $10^5$ or so order (or more):

- discover-style recommendations
- recommendation probabilities

Use `32D` when we have significantly less than $10^5$ orders:

- maller model
- fast top-item ranking

## Step 3: Generate Local Latent Vector Files

After training, generate local latent vectors from the saved checkpoint.

### 32D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/run_saved_model_32.py
```

### 128D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/run_saved_model_128.py
```

These scripts write JSON files such as:

- `item_latent_vectors_32.json`
- `component_latent_vectors_32.json`
- `user_latent_vectors_32.json`

or:

- `item_latent_vectors_128.json`
- `component_latent_vectors_128.json`
- `user_latent_vectors_128.json`

## Step 4: Publish Vectors To Supabase Vector Storage

If your serving stack uses the published vector payloads and vector bucket indexes, upload them after generating the checkpoint.

### 32D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/populate_vector_database_32.py
```

### 128D

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/populate_vector_database_128.py
```

Default buckets:

- `userspace-32d`
- `userspace-128d`

Important rule:

- do not mix 32D checkpoints with 128D buckets or outputs
- keep checkpoint, latent JSON, and vector bucket dimension aligned

## Step 5: Serve Recommendations

The backend-facing route is:

```http
POST /recommendations
```

Example request:

```json
{
  "userKey": "customer:123",
  "locationId": 7,
  "topK": 5,
  "strategy": "top_items"
}
```

Current serving implementation notes:

- `apps/zorgo_backend/api/main_service/src/routes/recommendations.ts` is the public route that handles auth and validation.
- `packages/zorgo/backend/recommendation.ts` forwards to the Python scorer using `location_id`.
- `apps/zorgo_backend/api/ml_api/app/simple_main.py` serves `POST /recommendations`.
- The Python scorer currently serves the 32D model only.
- `discover`, `activePersonality`, and rule-selection hydration are not part of the current serving draft.

Example `curl`:

```bash
curl -X POST http://localhost:3000/recommendations \
  -H "Content-Type: application/json" \
  -d '{
    "userKey": "customer:123",
    "locationId": 7,
    "topK": 5,
    "strategy": "top_items"
  }'
```

## Using It From Frontend Code

### Website core

```ts
import { createRecommendationService } from "@zorgo/website-core/src/services/recommendationService";

const recommendations = createRecommendationService({
  apiBaseUrl: "https://your-api.example.com",
  apiKey: "your-api-key",
});

const result = await recommendations.getRecommendations({
  userKey: "customer:123",
  locationId: 7,
  topK: 5,
  strategy: "top_items",
});
```

### Backend/shared library

```ts
import { getRecommendations } from "@zorgo/backend";

const result = await getRecommendations({
  userKey: "customer:123",
  locationId: 7,
  topK: 5,
  strategy: "top_items",
});
```

## Automatic Updates

There are now two kinds of updater:

- per-order user updates
- daily food/item updates

### Per-order user updates

These scripts update user embeddings as new orders come in:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/auto_updating_user_embeddings_32.py
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_user_embeddings_128.py
```

What they do:

- watch for new `order_items`
- apply online updates to user embeddings
- rewrite the checkpoint
- republish the user latent vectors

### Daily food/item updates

These scripts update item embeddings from unprocessed historical days:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_32_dimensions/auto_updating_food_embeddings_32.py
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_food_embeddings_128.py
```

What they do:

- group interactions by UTC day
- process every unprocessed day before the current UTC day
- update item embeddings from that day's orders
- update the shared `W/M` matrices by default
- rewrite the checkpoint
- republish the item latent vectors

### Important deployment note

These updater scripts are standalone listeners. They do not run unless you explicitly start them or wire them into backend/server startup.

## Recommended Production Rollout

If you are deploying the recommendation system fresh, this is the safest order:

1. Build current foodspace vectors.
2. Train the base model you want to use.
3. Generate local latent vector JSON.
4. Publish vectors to the correct Supabase bucket.
5. Start the serving layer that answers recommendation requests.
6. Start the updater listeners.

Recommended commands:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/embed_current_item_components_foodspace.py

python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/model_definition_and_training_128.py \
  --output-path apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/userspace_128d_weights.pt

python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/populate_vector_database_128.py

python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_user_embeddings_128.py
python3 apps/zorgo_backend/lib/food_recommendation_service/userspace_embedding_128_dimensions/auto_updating_food_embeddings_128.py
```

If you are using 32D instead, keep the entire chain on 32D.

## Operational Notes

### Historical backfill behavior

On first deployment of the daily food updater, it will process all historical UTC days that exist in the training data but are not yet marked as processed in its state file.

That means it can backfill days from before deployment.

### State files matter

The daily and per-order updaters track progress with local state files.

If you delete or reset those files:

- the updater may reprocess historical orders or days
- that may be intentional for rebuilds, but it should be treated as an operational decision

### Checkpoint compatibility

The updaters rewrite the same checkpoint format used by the normal training and loading pipeline, so they are intended to remain compatible with the recommendation service as long as the serving system reloads the updated model artifacts.

### UTC day boundary

Daily food updates use UTC day boundaries, not local restaurant time.

If a restaurant operates near midnight local time, remember that the updater groups orders by UTC date.

## Troubleshooting

### I get no recommendations

Check:

- the Python ML API is running
- `PYTHON_ML_API_URL` or `RECOMMENDATION_SERVICE_URL` points to the right service
- the `userKey` actually matches a known trained user
- the `locationId` is valid and allowed by auth
- the correct checkpoint and dimension are active

### A user gets "unknown user key"

That usually means:

- the `userKey` you sent does not match the format produced from historical orders
- the active model was trained before that user existed
- the serving process has not reloaded the newest checkpoint

### Menu changes are not showing up in recommendations

Check:

- item/component foodspace vectors were rebuilt
- the model was retrained or the daily food updater has run
- the serving process is using the latest checkpoint

## Short Version

If you just want the quickest path:

1. Run `embed_current_item_components_foodspace.py`.
2. Train `32D`.
3. Keep `apps/zorgo_backend/api/ml_api/app/simple_main.py` serving `POST /recommendations`.
4. Serve recommendations through `/recommendations`.
5. Start `auto_updating_user_embeddings_32.py`.
6. Start `auto_updating_food_embeddings_32.py`.

That gives you the current serving draft: 32D `top_items`, user updates per order, and daily food/model updates.
