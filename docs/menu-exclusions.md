# Menu Item Exclusions

Status: **feature exists and is in production use.** This doc records the playbook —
written after hiding carnitas items on Amigos Street Tacos (franchise_id 1), 2026-09-16.

## What it is

There is no `menu_exclusions` table. Exclusions are a side effect of the **visibility
condition group** rules engine:

- `visibility_condition_groups` (`supabase/migrations/20260728220927_remote_schema.sql`)
  — one row per `(franchise_id, platform)` rule, `platform` is `'website' | 'kiosk' | 'pos'`
  (not a wildcard — a franchise-wide hide needs one group per platform), `condition` is a
  `VisibilityConditionDocument` (day/time/platform rules, groups, or a constant
  `"always"`/`"never"`).
- `visibility_condition_group_assignments` — attaches a group to exactly one of
  `category_id` / `base_item_id` / `item_id`, with `effect` = `'include' | 'exclude'`.
  Excluding a `category_id` or `base_item_id` cascades down (base item inherits category,
  item inherits base item); `exclude` wins over `include`.

TS types: `VisibilityEffect`, `VisibilityConditionDocument`, `VisibilityConditionGroup`,
`VisibilityConditionGroupAssignment` in `packages/zorgo/universal/interfaces.ts` (~line 123
onward).

Read side: `getMenuExclusions(supabase, franchiseId, locationId, platform)` in
`packages/zorgo/universal/utils/menuUtils.ts` evaluates only assignments whose group's
`condition` currently resolves true, and returns the excluded `{categoryIds, baseItemIds,
itemIds}`. Consumed by `getMenu` (`apps/zorgo_backend/services/main_service/lib/menu.ts`)
and `MenuStore`. **`locationId` is currently unused — exclusions are franchise-wide, not
per-location.**

**Scope limit:** the assignment table only targets category/base_item/item. It cannot
target a `component_id`. An item that contains an ingredient as a *fixed* component
(`item_components`) is reachable by excluding that item/base_item. An ingredient offered as
a *selectable* option (`rule_components`, e.g. "Add Protein", "Select Filling") is not — the
only way to remove it as a choice is to delete or edit the `rule_components` row directly
(see below).

## How to apply an exclusion

1. **Prefer the dashboard UI** for one-off, single-platform changes: `apps/zorgo_site/app/
   (dashboard)/menu/components/visibilityPolicyEditor.tsx`, backed by
   `MenuManagementStore.ts` (`listVisibilityConditionGroups`, `createVisibilityConditionGroup`,
   `attachVisibilityConditionGroup`, etc). No REST/gateway endpoint exists for this — writes
   are either that dashboard's direct Supabase calls, or a migration.
2. **Use a migration** when the change needs to ship with other data cleanup, hit multiple
   platforms/items at once, or be reviewable/revertable in git. Pattern (see
   `20260823005100_zestia_menu_data_hygiene.sql` and `20260916120000_amigos_hide_carnitas.sql`):

   ```sql
   with new_groups as (
       insert into visibility_condition_groups (franchise_id, name, platform, condition, display_label, condition_version)
       select
           <franchise_id>,
           '<label>',
           platform,
           jsonb_build_object(
               'root', jsonb_build_object(
                   'id', gen_random_uuid()::text,
                   'name', null,
                   'type', 'group',
                   'operator', 'and',
                   'children', jsonb_build_array(
                       jsonb_build_object(
                           'id', gen_random_uuid()::text,
                           'type', 'constant',
                           'value', true,
                           'keyword', 'always'
                       )
                   )
               ),
               'version', 1
           ),
           'Always',
           1
       from unnest(array['website', 'kiosk', 'pos']) as platform  -- drop platforms you don't want hidden
       returning id
   )
   insert into visibility_condition_group_assignments (visibility_condition_group_id, base_item_id, effect)
   select new_groups.id, base_item_id, 'exclude'
   from new_groups, unnest(array[<base_item_id>, ...]) as base_item_id;
   ```

   Find the target `base_item_id`s by name/component match first — a name grep isn't enough,
   an item can carry an ingredient as a fixed component without it being in the name:

   ```sql
   -- name match
   select base_item_id, name from base_items where franchise_id = <id> and name ilike '%<term>%';

   -- fixed-component match (item_components), independent of name
   select bi.base_item_id, bi.name
   from item_components ic
   join items i on i.item_id = ic.item_id
   join base_items bi on bi.base_item_id = i.base_item_id
   join components c on c.id = ic.component_id
   where bi.franchise_id = <id> and c.name ilike '%<term>%';
   ```

3. **To also remove it as a selectable add-on** (out of scope for the exclusion tables),
   find and delete the `rule_components` rows directly — `option_id` is the primary key:

   ```sql
   select rc.option_id, rc.rule_id, ir.group_name, ir.item_id, ir.base_item_id, ir.category_id,
          rc.component_id, c.name as component_name
   from rule_components rc
   join item_rules ir on ir.rule_id = rc.rule_id
   join components c on c.id = rc.component_id
   where c.franchise_id = <id> and c.name ilike '%<term>%';

   delete from rule_components where option_id in (...);
   ```

   This is destructive (no re-enable path like the exclusion groups have) — confirm the
   `option_id` list before deleting.

4. Verify:

   ```sql
   select g.platform, a.base_item_id, a.effect
   from visibility_condition_group_assignments a
   join visibility_condition_groups g on g.id = a.visibility_condition_group_id
   where g.franchise_id = <id> and g.name = '<label>';
   ```

Migrations here are applied manually via the Supabase website per this repo's standard
workflow — write the file, review it, then run it.
