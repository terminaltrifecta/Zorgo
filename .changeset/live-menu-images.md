---
"@zorgo/next": patch
---

Fix `menuImageUrl` returning `null` for every item once `MenuStore`'s live refresh
replaces the prebuilt menu with data fetched straight from Supabase — that refresh
can never carry a `local_key` (a prebuild-only, filesystem-side-effecting stamp), so
any page relying on the documented store-swap pattern (seed from the prebuilt menu,
then swap to live `store.items`) lost every item photo the moment the client booted,
even though the item detail page (which never touches the store) kept showing them.

`useHydrateMenu` now also seeds a `image_id -> local_key` map from the prebuilt menu
it's given, and `menuImageUrl` falls back to it when a live-fetched image has no
`local_key` of its own. No site-side code change needed — this lands on the next
`@zorgo/next` bump.
