# ITEM VECTOR CONSTRUCTION

This pipeline builds ingredient-basis vectors for both components and items, then uploads them to Supabase Storage.

## Goal

Represent:

- each component as a weighted linear combination of ingredients
- each item as a weighted linear combination of components

Both are stored in the same vector space where basis dimensions are `ingredient_id`.

## Source Tables

- `component_ingredients(component_id, ingredient_id, grams_per_serving)`
- `item_components(item_id, component_id, servings_per_item)`

Weights used:

- component ingredient weight: `grams_per_serving`
- item ingredient weight: `sum(servings_per_item * grams_per_serving)`

## Output Format (Sparse)

The script uploads three JSON files:

- `<prefix>/ingredient_basis.json`
- `<prefix>/component_vectors.json`
- `<prefix>/item_vectors.json`

`component_vectors.json` shape:

```json
{
  "basis_type": "ingredient_id",
  "ingredient_ids": [1, 2, 3],
  "vector_format": "sparse",
  "coordinate_schema": {
    "fields": ["ingredient_id", "weight"],
    "weight_definition": "grams_per_serving"
  },
  "vectors_by_component_id": {
    "10": [
      { "ingredient_id": 1, "weight": 12.5 },
      { "ingredient_id": 3, "weight": 2.0 }
    ]
  }
}
```

`item_vectors.json` uses the same coordinate structure but keyed by `item_id`.

## Why Sparse Works for Embeddings Later

Sparse storage is just a compact representation of the same vector. We can reconstruct dense vectors when needed by using `ingredient_basis.json` as the basis order.

Example densification logic:

```python
def densify(coordinates, ingredient_ids):
    idx = {ing_id: i for i, ing_id in enumerate(ingredient_ids)}
    vec = [0.0] * len(ingredient_ids)
    for c in coordinates:
        vec[idx[c["ingredient_id"]]] = float(c["weight"])
    return vec
```

## Environment Variables

Required:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_ANON_KEY` fallback)
- `SUPABASE_VECTOR_BUCKET` (destination storage bucket)

Note:

- the script auto-loads a nearby `.env` (current working directory first, then parent directories from the script path)
- exported shell env vars still take precedence

Optional:

- custom storage prefix by calling `generate_and_upload_item_component_vectors(..., storage_prefix="your/prefix")`

Default prefix: `food_recommendation/v1`

## Run

From repo root:

```bash
python3 apps/zorgo_backend/lib/food_recommendation_service/item_ingredient_embedding_functions.py
```

If successful, it prints a JSON summary with counts and basis dimension.

## Programmatic Use

```python
from apps.zorgo_backend.lib.food_recommendation_service.item_ingredient_embedding_functions import (
    generate_and_upload_item_component_vectors,
)

summary = generate_and_upload_item_component_vectors(
    bucket="your_bucket_name",
    storage_prefix="food_recommendation/v1",
)
print(summary)
```
