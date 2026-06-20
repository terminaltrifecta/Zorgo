# Next-Best Component Edit

The component recommendation system is an incremental optimizer. It does not
try to rebuild the entire item in one response. Instead, for a specific user and
menu item, it asks: "Given the item exactly as it is configured right now, what
single legal add or remove action would most improve the predicted satisfaction
score?"

The first step is to construct the current item state. Let `D` be the set of
default component IDs for the item from `item_components`. The request supplies
`currentModifications`, which may contain additions, removals, selections, or
other accepted shapes. These are normalized into events. ``Add events" insert a
component into the current set, and remove events delete it:

```text
C = apply_modifications(D, currentModifications)
```

The model also constructs a current item embedding. The saved model gives the
base item an embedding `v_item`. Each component has an embedding `v_c`. Since
component effects are additive, the current configured item is represented as:

```text
v_current = v_item + sum(v_c for added components) - sum(v_c for removed components)
```

This means the endpoint scores recommendations relative to what the customer has
already done in the cart, not relative to a stale menu default.

Next, the system determines which components are legal candidates. It resolves
rules that apply to the item, its base item, or its category, then loads matching
`rule_components`. These rule-backed components form the allowed option set
`A`. Add candidates are legal components that are not currently selected:

```text
add_candidates = A - C
```

Remove candidates are legal rule-backed components that are currently selected:

```text
remove_candidates = A intersect C
```

For each candidate edit, the system creates a hypothetical edited embedding.
For an add:

```text
v_edit = v_current + v_c
```

For a remove:

```text
v_edit = v_current - v_c
```

The scoring function depends on the model. The 32D recommender uses a user-item
dot product:

```text
score(u, v) = user_embedding(u) dot v
```

The 128D recommender uses the model's density log-probability when density mode
is enabled. In both cases, higher is better. The practical ranking signal is the
score improvement:

```text
delta = score(u, v_edit) - score(u, v_current)
```

Any edit with `delta <= 0` is discarded. The remaining positive-delta edits are
sorted by `(delta, score)` descending, capped at three, and returned with rule
metadata, component metadata, price/upcharge information, and the original
`currentScore`.

This design makes the Node endpoint useful for live customizer experiences. A
frontend can call `POST /component-recommendations` after each meaningful state
change, render a small prompt such as "add carnitas" or "remove sour cream", and
then call again after the user accepts or ignores the suggestion. The model stays
fast, explainable, and context-aware because each response is only the next best
legal move from the customer's current configuration.