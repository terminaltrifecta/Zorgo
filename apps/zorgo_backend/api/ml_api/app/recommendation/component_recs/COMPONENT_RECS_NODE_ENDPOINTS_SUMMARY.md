# Component Recommendations: Current State

The component recommendation system is currently organized around a practical
Node-facing API that product clients should call instead of talking directly to
the Python ML service. The main public integration point is the authenticated
`POST /component-recommendations` route in the main service. That route accepts
a user identity, `locationId`, `itemId`, optional `currentModifications`, an
optional `model` (`32d` or `128d`), and `topK` capped at three.

Functionally, the system recommends the next best legal component edit for a
menu item. It starts from the item's default components, applies the cart or
customizer's live modification state, then scores possible add/remove actions
against the applicable item rules. The Python side filters out illegal options
and any recommendation with a non-positive score delta. This makes the endpoint
well suited for incremental UI prompts such as "add carnitas", "remove sour
cream", or "try this topping" while a customer is configuring an item.

The Node route adds most of the production utility around the model call. It
validates request shape with Zod, requires either `userKey` or `customerId`,
checks that the caller can access the requested location, resolves the effective
recommendation identity, and forwards the request to the configured Python ML
endpoint. By default, `model: "32d"` maps to `/component-recommendations/32` and
`model: "128d"` maps to `/component-recommendations/128`, with environment
variables available for overriding the ML base URL or path.

After receiving ML output, Node enriches recommendation rows from Supabase. It
loads the referenced `components` and `item_rules`, then returns frontend-ready
camelCase fields: `rank`, `action`, `quantity`, `delta`, `currentScore`,
`baseItemScore`, `groupName`, `upchargePrice`, `component`, and `rule`. This
keeps clients from needing to understand internal component IDs or make extra
database calls before rendering suggestions.

In practice, clients should send the customizer's current state on every
request and re-request after a user accepts a suggestion. The system is designed
for short, explainable, high-confidence nudges rather than replacing the whole
customization flow. A separate standalone Python optimizer now exists for
rule-by-rule full-build optimization of highly customizable items, but it is not
currently exposed through the Node endpoints.