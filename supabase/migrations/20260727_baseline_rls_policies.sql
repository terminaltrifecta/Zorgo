-- Baseline snapshot of the live RLS state, dumped from pg_policies / pg_class 2026-07-27.
-- 205 policies across 67 tables; 99 tables with RLS enabled.
--
-- DO NOT APPLY to the existing database — every object below already exists there.
-- This file is the reviewable record of what is live (audit §6 step 1); migrations are
-- applied by hand through the Supabase website, so the repo had 7 of 205 before this.
-- From here on, policy changes are diffs against this file.
--
-- Facts worth keeping in view while reading it (docs/authorization-audit.md):
--   * every policy is PERMISSIVE, so policies OR together — adding one can only widen access
--   * the three policies named "JWT franchise access can read franchise branding" sit on
--     locations, promotions and location_tables, not franchise_branding
--   * a large share of the set is `using (true)` for `authenticated`, i.e. tenant isolation
--     is not enforced in SQL for those tables
--   * device_health has a policy but RLS is *off* on it, so the policy is inert — it is the
--     only policy-bearing table missing from section 1 (audit C2)
--
-- Helper functions referenced below (jwt_franchise_ids, jwt_location_ids, is_authenticated,
-- is_franchise_owner, is_portal_user, portal_role) live in zorgo_jwt_rls_helpers.sql and
-- 20260723_permissions_scope_shim.sql.

-- ---------------------------------------------------------------------------
-- 1. RLS enablement
-- ---------------------------------------------------------------------------

alter table public.agent_alerts enable row level security;
alter table public.agent_skill_config enable row level security;
alter table public.api_keys enable row level security;
alter table public.base_items enable row level security;
alter table public.categories enable row level security;
alter table public.charge_statuses enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.charges enable row level security;
alter table public.component_containers enable row level security;
alter table public.component_ingredients enable row level security;
alter table public.component_preparation enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.component_quantity_behaviors enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.component_types enable row level security;
alter table public.components enable row level security;
alter table public.container_types enable row level security;
alter table public.containers enable row level security;
alter table public.customer_behavior_traits enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.customers enable row level security;
alter table public.dashboard_layouts enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.dashboard_widgets enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.device_errors enable row level security;
alter table public.device_locations enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.device_settings enable row level security;
alter table public.device_types enable row level security;
alter table public.devices enable row level security;
alter table public.drawer_transactions enable row level security;
alter table public.employee_timeclock enable row level security;
alter table public.employees enable row level security;
alter table public.events enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.fndds_ingredients enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.franchise_branding enable row level security;
alter table public.franchise_feature_config enable row level security;
alter table public.franchise_info enable row level security;
alter table public.franchise_marketing enable row level security;
alter table public.franchise_requests enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.franchises enable row level security;
alter table public.gpu_corrections enable row level security;
alter table public.health enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.ingredient_categories enable row level security;
alter table public.ingredients enable row level security;
alter table public.integration_connections enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.integration_orders enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.interactions enable row level security;
alter table public.inventory_observations enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.item_components enable row level security;
alter table public.item_rules enable row level security;
alter table public.item_statuses enable row level security;
alter table public.items enable row level security;
alter table public.leads enable row level security;
alter table public.live_component_ingredient_covariance_entries enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.live_component_ingredient_covariance_matrices enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.live_component_ingredients enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.live_item_components enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.location_closures enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.location_component_units enable row level security;
alter table public.location_components enable row level security;
alter table public.location_ingredient_units enable row level security;
alter table public.location_ingredients enable row level security;
alter table public.location_integrations enable row level security;
alter table public.location_tables enable row level security;
alter table public.locations enable row level security;
alter table public.marketing_consent enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.metrics enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.order_item_components enable row level security;
alter table public.order_item_selected_components enable row level security;
alter table public.order_item_selected_items enable row level security;
alter table public.order_items enable row level security;
alter table public.order_methods enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.order_statuses enable row level security;
alter table public.order_types enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.orders enable row level security;
alter table public.outbound_messages enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.permissions enable row level security;
alter table public.personal_marketer_runs enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.print_jobs enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.printer_specs enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.promotion_types enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.promotions enable row level security;
alter table public.receipt_components enable row level security;
alter table public.receipt_layout enable row level security;
alter table public.receipt_templates enable row level security;
alter table public.receipts enable row level security;
alter table public.requests enable row level security;
alter table public.rule_components enable row level security;
alter table public.rule_items enable row level security;
alter table public.sales_blocks enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.shift_statuses enable row level security;
alter table public.shifts enable row level security;
alter table public.shortened_urls enable row level security;
alter table public.site_secrets enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.supplier_order_items enable row level security;
alter table public.supplier_order_statuses enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.supplier_orders enable row level security;
alter table public.suppliers enable row level security;
alter table public.user_settings enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.visibility_condition_group_assignments enable row level security;
alter table public.visibility_condition_groups enable row level security;
alter table public.wastage enable row level security;  -- no policies: deny-all to anon/authenticated
alter table public.work_periods enable row level security;
alter table public.zorgo_ingredients enable row level security;

-- ---------------------------------------------------------------------------
-- 2. Policies
-- ---------------------------------------------------------------------------

create policy "Portal users can read their own alerts" on public.agent_alerts as permissive for select to authenticated
  using (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.portal_role IS NOT NULL))))));
create policy "Portal users can update their own alerts" on public.agent_alerts as permissive for update to authenticated
  using (((user_id = auth.uid()) AND (EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.portal_role IS NOT NULL))))));
create policy "Users with permissions can read agent alerts" on public.agent_alerts as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_alerts.franchise_id)))));
create policy "Users with permissions can update agent alerts" on public.agent_alerts as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_alerts.franchise_id)))))
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_alerts.franchise_id)))));
create policy "Users with permissions can insert skill config" on public.agent_skill_config as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_skill_config.franchise_id)))));
create policy "Users with permissions can read skill config" on public.agent_skill_config as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_skill_config.franchise_id)))));
create policy "Users with permissions can update skill config" on public.agent_skill_config as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_skill_config.franchise_id)))))
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = agent_skill_config.franchise_id)))));
create policy "read api key to verify" on public.api_keys as permissive for select to public
  using (true);
create policy "delete base items for auth users" on public.base_items as permissive for delete to authenticated
  using (true);
create policy "insert base items for auth users" on public.base_items as permissive for insert to authenticated
  with check (true);
create policy "select base items for auth users" on public.base_items as permissive for select to anon, authenticated
  using (true);
create policy "update base items for auth users" on public.base_items as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete categories for authenticated users" on public.categories as permissive for delete to authenticated
  using (true);
create policy "insert categories for authenticated users" on public.categories as permissive for insert to authenticated
  with check (true);
create policy "select trans category" on public.categories as permissive for select to anon, authenticated
  using (true);
create policy "update categories for authenticated users" on public.categories as permissive for update to authenticated
  using (true);
create policy "view categories" on public.categories as permissive for select to public
  using (true);
create policy "select for auth users" on public.charges as permissive for select to authenticated
  using (true);
create policy "delete component containers for auth users" on public.component_containers as permissive for delete to authenticated
  using (true);
create policy "insert component containers for auth users" on public.component_containers as permissive for insert to authenticated
  with check (true);
create policy "select component containers for auth users" on public.component_containers as permissive for select to authenticated
  using (true);
create policy "update component containers for auth users" on public.component_containers as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete component ingredients for auth users" on public.component_ingredients as permissive for delete to authenticated
  using (true);
create policy "insert component ingredients for auth users" on public.component_ingredients as permissive for insert to authenticated
  with check (true);
create policy "select component ingredients for auth users" on public.component_ingredients as permissive for select to authenticated
  using (true);
create policy "update component ingredients for auth users" on public.component_ingredients as permissive for update to authenticated
  using (true)
  with check (true);
create policy "select component types for auth users" on public.component_types as permissive for select to authenticated
  using (true);
create policy "Enable read access for all users" on public.components as permissive for select to public
  using (true);
create policy "delete components for auth users" on public.components as permissive for delete to authenticated
  using (true);
create policy "insert components for auth users" on public.components as permissive for insert to authenticated
  with check (true);
create policy "update components for auth users" on public.components as permissive for update to authenticated
  using (true)
  with check (true);
create policy "select container types from auth users" on public.container_types as permissive for select to authenticated
  using (true);
create policy "delete containers for auth users" on public.containers as permissive for delete to authenticated
  using (true);
create policy "insert containers for auth users" on public.containers as permissive for insert to authenticated
  with check (true);
create policy "select containers for auth users" on public.containers as permissive for select to authenticated
  using (true);
create policy "update containers for auth users" on public.containers as permissive for update to authenticated
  using (true)
  with check (true);
create policy "  update customers for auth users" on public.customers as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete customers for auth users" on public.customers as permissive for delete to authenticated
  using (true);
create policy "insert for auth users on table customers" on public.customers as permissive for insert to authenticated
  with check (true);
create policy "select customers for auth users" on public.customers as permissive for select to authenticated
  using (true);
create policy "Authenticated can insert device_errors" on public.device_errors as permissive for insert to authenticated
  with check (true);
create policy "Devices can insert their own errors" on public.device_errors as permissive for insert to public
  with check (((device_id)::text = ((current_setting('request.headers'::text, true))::json ->> 'x-zorgo-device-id'::text)));
create policy "Authenticated users can read device_health" on public.device_health as permissive for select to authenticated
  using (true);
create policy "JWT location access can read and write" on public.device_settings as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM devices d
  WHERE ((d.device_id = device_settings.device_id) AND (d.location_id = ANY (jwt_location_ids()))))))
  with check ((EXISTS ( SELECT 1
   FROM devices d
  WHERE ((d.device_id = device_settings.device_id) AND (d.location_id = ANY (jwt_location_ids()))))));
create policy device_settings_device_self on public.device_settings as permissive for all to authenticated
  using ((device_id = (NULLIF(((auth.jwt() -> 'user_metadata'::text) ->> 'device_id'::text), ''::text))::integer))
  with check ((device_id = (NULLIF(((auth.jwt() -> 'user_metadata'::text) ->> 'device_id'::text), ''::text))::integer));
create policy device_settings_staff on public.device_settings as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM ((devices d
     JOIN locations l ON ((l.location_id = d.location_id)))
     JOIN permissions p ON ((p.user_id = auth.uid())))
  WHERE ((d.device_id = device_settings.device_id) AND ((p.location_id = d.location_id) OR ((p.location_id IS NULL) AND (p.franchise_id = l.franchise_id)))))))
  with check ((EXISTS ( SELECT 1
   FROM ((devices d
     JOIN locations l ON ((l.location_id = d.location_id)))
     JOIN permissions p ON ((p.user_id = auth.uid())))
  WHERE ((d.device_id = device_settings.device_id) AND ((p.location_id = d.location_id) OR ((p.location_id IS NULL) AND (p.franchise_id = l.franchise_id)))))));
create policy "read types" on public.device_types as permissive for select to authenticated
  using (true);
create policy "Allow reading devices" on public.devices as permissive for select to public
  using (true);
create policy "Authenticated can read devices" on public.devices as permissive for select to authenticated
  using (true);
create policy "Authenticated can update devices" on public.devices as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Devices can update their last_seen" on public.devices as permissive for update to public
  using (((device_id)::text = ((current_setting('request.headers'::text, true))::json ->> 'x-zorgo-device-id'::text)))
  with check (((device_id)::text = ((current_setting('request.headers'::text, true))::json ->> 'x-zorgo-device-id'::text)));
create policy "Enable insert for authenticated users only" on public.devices as permissive for insert to authenticated
  with check (true);
create policy "select for auth users" on public.devices as permissive for select to authenticated
  using (true);
create policy "Enable insert for authenticated users only" on public.drawer_transactions as permissive for insert to authenticated
  with check (true);
create policy "Enable read access for all users" on public.drawer_transactions as permissive for select to authenticated
  using (true);
create policy "Enable insert for authenticated users only" on public.employee_timeclock as permissive for insert to authenticated
  with check (true);
create policy employee_timeclock_delete_planned_franchise_or_self on public.employee_timeclock as permissive for delete to authenticated
  using (((is_planned = true) AND ((EXISTS ( SELECT 1
   FROM ((employees e
     JOIN locations loc ON ((loc.location_id = employee_timeclock.location_id)))
     JOIN permissions p ON (((p.franchise_id = e.franchise_id) AND (p.franchise_id = loc.franchise_id))))
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (p.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM employees e
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (e.user_id = auth.uid())))))));
create policy employee_timeclock_insert_franchise_or_self on public.employee_timeclock as permissive for insert to authenticated
  with check (((EXISTS ( SELECT 1
   FROM ((employees e
     JOIN locations loc ON ((loc.location_id = employee_timeclock.location_id)))
     JOIN permissions p ON (((p.franchise_id = e.franchise_id) AND (p.franchise_id = loc.franchise_id))))
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (p.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM employees e
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (e.user_id = auth.uid()))))));
create policy employee_timeclock_select_franchise_or_self on public.employee_timeclock as permissive for select to authenticated
  using (((EXISTS ( SELECT 1
   FROM ((employees e
     JOIN locations loc ON ((loc.location_id = employee_timeclock.location_id)))
     JOIN permissions p ON (((p.franchise_id = e.franchise_id) AND (p.franchise_id = loc.franchise_id))))
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (p.user_id = auth.uid())))) OR (EXISTS ( SELECT 1
   FROM employees e
  WHERE ((e.employee_id = employee_timeclock.employee_id) AND (e.user_id = auth.uid()))))));
create policy "delete for auth users on employees" on public.employees as permissive for delete to authenticated
  using (true);
create policy "employees can read own record" on public.employees as permissive for select to public
  using ((user_id = auth.uid()));
create policy "employees can update own display fields" on public.employees as permissive for update to public
  using ((user_id = auth.uid()))
  with check ((user_id = auth.uid()));
create policy "insert for auth users on employees" on public.employees as permissive for insert to authenticated
  with check (true);
create policy "select for auth users" on public.employees as permissive for select to authenticated
  using (true);
create policy "Managers can create designs for their franchise" on public.franchise_branding as permissive for insert to public
  with check ((EXISTS ( SELECT 1
   FROM franchises
  WHERE ((franchises.franchise_id = franchise_branding.franchise_id) AND (franchises.manager_id = auth.uid())))));
create policy "Managers can delete designs for their franchise" on public.franchise_branding as permissive for delete to public
  using ((EXISTS ( SELECT 1
   FROM franchises
  WHERE ((franchises.franchise_id = franchise_branding.franchise_id) AND (franchises.manager_id = auth.uid())))));
create policy "Managers can view designs for their franchise" on public.franchise_branding as permissive for select to public
  using ((EXISTS ( SELECT 1
   FROM franchises
  WHERE ((franchises.franchise_id = franchise_branding.franchise_id) AND (franchises.manager_id = auth.uid())))));
create policy "People can read franchise branding" on public.franchise_branding as permissive for select to authenticated
  using (true);
create policy "Public can read franchise branding" on public.franchise_branding as permissive for select to anon
  using (true);
create policy "Users with permissions can insert franchise branding" on public.franchise_branding as permissive for insert to authenticated
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = franchise_branding.franchise_id)))));
create policy "Users with permissions can read franchise branding" on public.franchise_branding as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = franchise_branding.franchise_id)))));
create policy "Users with permissions can update franchise branding" on public.franchise_branding as permissive for update to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = franchise_branding.franchise_id)))))
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = franchise_branding.franchise_id)))));
create policy franchise_feature_config_anon_read on public.franchise_feature_config as permissive for select to anon
  using (true);
create policy franchise_feature_config_authenticated_access on public.franchise_feature_config as permissive for all to authenticated
  using (is_authenticated(p_franchise_id => (franchise_id)::bigint))
  with check (is_authenticated(p_franchise_id => (franchise_id)::bigint));
create policy "Users with permissions can read franchise info" on public.franchise_info as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.user_id = auth.uid()) AND (permissions.franchise_id = franchise_info.franchise_id)))));
create policy "Users can manage their own marketing" on public.franchise_marketing as permissive for all to public
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.franchise_id = permissions.franchise_id) AND (permissions.user_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.franchise_id = permissions.franchise_id) AND (permissions.user_id = auth.uid())))));
create policy "Franchise Add" on public.franchises as permissive for insert to authenticated
  with check (true);
create policy "Managers can update their own franchise" on public.franchises as permissive for update to public
  using ((auth.uid() = manager_id))
  with check ((auth.uid() = manager_id));
create policy "Managers can view their own franchise" on public.franchises as permissive for select to public
  using ((auth.uid() = manager_id));
create policy "allow select for franchise on auth" on public.franchises as permissive for select to anon, authenticated
  using (true);
create policy add on public.gpu_corrections as permissive for insert to authenticated
  with check (true);
create policy del on public.gpu_corrections as permissive for delete to authenticated
  using (true);
create policy read on public.gpu_corrections as permissive for select to authenticated
  using (true);
create policy update on public.gpu_corrections as permissive for update to authenticated
  using (true);
create policy "delete categories for auth users" on public.ingredient_categories as permissive for delete to authenticated
  using (true);
create policy "insert categories for auth users" on public.ingredient_categories as permissive for insert to authenticated
  with check (true);
create policy "select categories for auth users" on public.ingredient_categories as permissive for select to authenticated
  using (true);
create policy "update categories for auth users" on public.ingredient_categories as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete ingredients for auth users" on public.ingredients as permissive for delete to authenticated
  using (true);
create policy "insert ingredients for auth users" on public.ingredients as permissive for insert to authenticated
  with check (true);
create policy "select ingredients for auth users" on public.ingredients as permissive for select to authenticated
  using (true);
create policy "update ingredients for auth users" on public.ingredients as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Read Interactions" on public.interactions as permissive for select to authenticated
  using (true);
create policy "serect ineracon" on public.interactions as permissive for insert to public
  with check (true);
create policy "uhm anyone can insert interactions?????" on public.interactions as permissive for insert to anon, authenticated
  with check (true);
create policy "Enable read access for all users" on public.item_components as permissive for select to public
  using (true);
create policy "delete item components for auth users" on public.item_components as permissive for delete to authenticated
  using (true);
create policy "insert item components for auth users" on public.item_components as permissive for insert to authenticated
  with check (true);
create policy "update item components for auth users" on public.item_components as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete item rules for auth users" on public.item_rules as permissive for delete to authenticated
  using (true);
create policy "insert item rules for auth users" on public.item_rules as permissive for insert to authenticated
  with check (true);
create policy "select item rules for auth users" on public.item_rules as permissive for select to anon, authenticated
  using (true);
create policy "update item rules for auth users" on public.item_rules as permissive for update to authenticated
  using (true)
  with check (true);
create policy "select item status for auth users" on public.item_statuses as permissive for select to authenticated
  using (true);
create policy "delete items for auth users" on public.items as permissive for delete to authenticated
  using (true);
create policy "insert items for auth users" on public.items as permissive for insert to authenticated
  with check (true);
create policy "select items for auth users" on public.items as permissive for select to anon, authenticated
  using (true);
create policy "update items for auth users" on public.items as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Portal admins can delete leads" on public.leads as permissive for delete to authenticated
  using ((portal_role() = 'admin'::text));
create policy "Portal users can insert leads" on public.leads as permissive for insert to authenticated
  with check (is_portal_user());
create policy "Portal users can read leads" on public.leads as permissive for select to authenticated
  using (is_portal_user());
create policy "Portal users can update leads" on public.leads as permissive for update to authenticated
  using (is_portal_user());
create policy lc_units_read on public.location_component_units as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM (location_components lc
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = lc.location_id)))))
  WHERE ((lc.location_component_id = location_component_units.location_component_id) AND (p.user_id = auth.uid())))));
create policy lc_units_write on public.location_component_units as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM (location_components lc
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = lc.location_id)))))
  WHERE ((lc.location_component_id = location_component_units.location_component_id) AND (p.user_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM (location_components lc
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = lc.location_id)))))
  WHERE ((lc.location_component_id = location_component_units.location_component_id) AND (p.user_id = auth.uid())))));
create policy "delete location components for auth users" on public.location_components as permissive for delete to authenticated
  using (true);
create policy "insert location components for auth users" on public.location_components as permissive for insert to authenticated
  with check (true);
create policy "select location components for auth users" on public.location_components as permissive for select to authenticated
  using (true);
create policy "update location components for auth users" on public.location_components as permissive for update to authenticated
  using (true)
  with check (true);
create policy li_units_read on public.location_ingredient_units as permissive for select to authenticated
  using ((EXISTS ( SELECT 1
   FROM (location_ingredients li
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = li.location_id)))))
  WHERE ((li.location_ingredient_id = location_ingredient_units.location_ingredient_id) AND (p.user_id = auth.uid())))));
create policy li_units_write on public.location_ingredient_units as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM (location_ingredients li
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = li.location_id)))))
  WHERE ((li.location_ingredient_id = location_ingredient_units.location_ingredient_id) AND (p.user_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM (location_ingredients li
     JOIN permissions p ON ((p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = li.location_id)))))
  WHERE ((li.location_ingredient_id = location_ingredient_units.location_ingredient_id) AND (p.user_id = auth.uid())))));
create policy "delete location ingredients for auth users" on public.location_ingredients as permissive for delete to authenticated
  using (true);
create policy "insert location ingredients for auth users" on public.location_ingredients as permissive for insert to authenticated
  with check (true);
create policy "select location ingredients for auth users" on public.location_ingredients as permissive for select to authenticated
  using (true);
create policy "update location ingredients for auth users" on public.location_ingredients as permissive for update to authenticated
  using (true)
  with check (true);
create policy location_integrations_read on public.location_integrations as permissive for select to public
  using ((location_id = ANY (jwt_location_ids())));
create policy "JWT franchise access can read franchise branding" on public.location_tables as permissive for select to authenticated
  using ((location_id = ANY (jwt_location_ids())));
create policy "location_tables: franchise managers write" on public.location_tables as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.user_id = auth.uid()) AND (p.location_id IS NULL) AND (p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = location_tables.location_id)))))))
  with check ((EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.user_id = auth.uid()) AND (p.location_id IS NULL) AND (p.franchise_id = ( SELECT locations.franchise_id
           FROM locations
          WHERE (locations.location_id = location_tables.location_id)))))));
create policy "location_tables: permitted users read" on public.location_tables as permissive for select to authenticated
  using (is_authenticated(p_location_id => (location_id)::bigint));
create policy "Enable read access for all users" on public.locations as permissive for select to public
  using (true);
create policy "JWT franchise access can read franchise branding" on public.locations as permissive for select to authenticated
  using ((location_id = ANY (jwt_location_ids())));
create policy "Users can create locations" on public.locations as permissive for insert to public
  with check ((auth.uid() = user_id));
create policy "Users can delete their own locations" on public.locations as permissive for delete to public
  using ((auth.uid() = user_id));
create policy "Users can update their own locations" on public.locations as permissive for update to public
  using ((auth.uid() = user_id))
  with check ((auth.uid() = user_id));
create policy "delete locations for auth users" on public.locations as permissive for delete to authenticated
  using (true);
create policy "insert locations for auth users" on public.locations as permissive for insert to authenticated
  with check (true);
create policy "update locations for auth users" on public.locations as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete order item details for auth users" on public.order_item_components as permissive for delete to authenticated
  using (true);
create policy "insert order item details for auth users" on public.order_item_components as permissive for insert to authenticated
  with check (true);
create policy "select order item details for auth users" on public.order_item_components as permissive for select to authenticated
  using (true);
create policy "update order item details for auth users" on public.order_item_components as permissive for update to authenticated
  using (true)
  with check (true);
create policy "select mods" on public.order_item_selected_components as permissive for select to authenticated
  using (true);
create policy "Enable insert for authenticated users only" on public.order_item_selected_items as permissive for insert to authenticated
  with check (true);
create policy "allow select for auth users" on public.order_item_selected_items as permissive for select to authenticated
  using (true);
create policy "delete order items for auth users" on public.order_items as permissive for delete to authenticated
  using (true);
create policy "insert order items for auth users" on public.order_items as permissive for insert to authenticated
  with check (true);
create policy "select order items for auth users" on public.order_items as permissive for select to authenticated
  using (true);
create policy "update order items for auth users" on public.order_items as permissive for update to authenticated
  using (true)
  with check (true);
create policy "select order statuses for auth users" on public.order_statuses as permissive for select to authenticated
  using (true);
create policy "delete orders for auth users" on public.orders as permissive for delete to authenticated
  using (true);
create policy "insert orders for auth users" on public.orders as permissive for insert to authenticated
  with check (true);
create policy "select orders for auth users" on public.orders as permissive for select to authenticated
  using (true);
create policy "update orders for auth users" on public.orders as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Franchise owners can manage permissions" on public.permissions as permissive for all to public
  using (is_franchise_owner(franchise_id))
  with check ((is_franchise_owner(franchise_id) AND (portal_role IS NULL)));
create policy "Franchise owners can view all franchise members" on public.permissions as permissive for select to public
  using (is_franchise_owner(franchise_id));
create policy "Users can view their own permissions" on public.permissions as permissive for select to public
  using ((auth.uid() = user_id));
create policy "Allow New Promotions" on public.promotions as permissive for all to public
  using ((((franchise_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.franchise_id = promotions.franchise_id) AND (p.user_id = auth.uid()))))) OR ((location_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM (permissions p
     JOIN locations l ON ((l.franchise_id = p.franchise_id)))
  WHERE ((l.location_id = promotions.location_id) AND (p.user_id = auth.uid())))))))
  with check ((((franchise_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.franchise_id = promotions.franchise_id) AND (p.user_id = auth.uid()))))) OR ((location_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM (permissions p
     JOIN locations l ON ((l.franchise_id = p.franchise_id)))
  WHERE ((l.location_id = promotions.location_id) AND (p.user_id = auth.uid())))))));
create policy "JWT franchise access can read franchise branding" on public.promotions as permissive for select to anon, authenticated
  using ((franchise_id = ANY (jwt_franchise_ids())));
create policy "read promos" on public.promotions as permissive for select to anon, authenticated
  using (true);
create policy "Enable read access for all users" on public.receipt_components as permissive for select to public
  using (true);
create policy "Allow auth users to CRUD layouts" on public.receipt_layout as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM (receipt_templates rt
     JOIN permissions p ON ((p.franchise_id = rt.franchise_id)))
  WHERE ((rt.template_id = receipt_layout.template_id) AND (p.user_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM (receipt_templates rt
     JOIN permissions p ON ((p.franchise_id = rt.franchise_id)))
  WHERE ((rt.template_id = receipt_layout.template_id) AND (p.user_id = auth.uid())))));
create policy "Enable read access for all users" on public.receipt_layout as permissive for select to public
  using (true);
create policy "Allow receipt interaction for auth users" on public.receipt_templates as permissive for all to public
  using (((franchise_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.franchise_id = receipt_templates.franchise_id) AND (p.user_id = auth.uid()))))))
  with check (((franchise_id IS NOT NULL) AND (EXISTS ( SELECT 1
   FROM permissions p
  WHERE ((p.franchise_id = receipt_templates.franchise_id) AND (p.user_id = auth.uid()))))));
create policy "Enable read access for all users" on public.receipt_templates as permissive for select to public
  using (true);
create policy "Receipt Permissions for Franchise Owners" on public.receipts as permissive for all to authenticated
  using ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.franchise_id = receipts.franchise_id) AND (permissions.user_id = auth.uid())))))
  with check ((EXISTS ( SELECT 1
   FROM permissions
  WHERE ((permissions.franchise_id = receipts.franchise_id) AND (permissions.user_id = auth.uid())))));
create policy "select for authed users" on public.receipts as permissive for select to authenticated
  using (true);
create policy "Users can insert own request" on public.requests as permissive for insert to authenticated
  with check ((auth.uid() = user_id));
create policy "Users can select own request" on public.requests as permissive for select to authenticated
  using ((auth.uid() = user_id));
create policy "delete component rule options for auth users" on public.rule_components as permissive for delete to authenticated
  using (true);
create policy "insert component rule options for auth users" on public.rule_components as permissive for insert to authenticated
  with check (true);
create policy "select component rule options for auth users" on public.rule_components as permissive for select to anon, authenticated
  using (true);
create policy "update component rule options for auth users" on public.rule_components as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Enable read access for all users" on public.rule_items as permissive for select to anon, authenticated
  using (true);
create policy "Policy with security definer functions" on public.rule_items as permissive for all to authenticated
  using (true)
  with check (true);
create policy "insert for auth users on shift statuses" on public.shift_statuses as permissive for insert to authenticated
  with check (true);
create policy "select on shift statuses for auth users" on public.shift_statuses as permissive for select to authenticated
  using (true);
create policy "delete for auth on shifts" on public.shifts as permissive for delete to authenticated
  using (true);
create policy "insert for auth users on shifts" on public.shifts as permissive for insert to authenticated
  with check (true);
create policy "select for auth users on shifts" on public.shifts as permissive for select to authenticated
  using (true);
create policy "Public can resolve active slugs" on public.shortened_urls as permissive for select to public
  using (((is_active = true) AND ((expires_at > now()) OR (expires_at IS NULL))));
create policy "Users can manage URLs for their franchises" on public.shortened_urls as permissive for all to authenticated
  using (true);
create policy "delete supplier order items for auth users" on public.supplier_order_items as permissive for delete to authenticated
  using (true);
create policy "insert supplier order items for auth users" on public.supplier_order_items as permissive for insert to authenticated
  with check (true);
create policy "select supplier order items for auth users" on public.supplier_order_items as permissive for select to authenticated
  using (true);
create policy "update supplier order items for auth users" on public.supplier_order_items as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete supplier orders for auth users" on public.supplier_orders as permissive for delete to authenticated
  using (true);
create policy "insert supplier orders for auth users" on public.supplier_orders as permissive for insert to authenticated
  with check (true);
create policy "select supplier orders for auth users" on public.supplier_orders as permissive for select to authenticated
  using (true);
create policy "update supplier orders for auth users" on public.supplier_orders as permissive for update to authenticated
  using (true)
  with check (true);
create policy "delete suppliers for auth users" on public.suppliers as permissive for delete to authenticated
  using (true);
create policy "insert suppliers for auth users" on public.suppliers as permissive for insert to authenticated
  with check (true);
create policy "select suppliers for auth users" on public.suppliers as permissive for select to authenticated
  using (true);
create policy "update suppliers for auth users" on public.suppliers as permissive for update to authenticated
  using (true)
  with check (true);
create policy "Enable delete for authenticated users only" on public.visibility_condition_group_assignments as permissive for delete to authenticated
  using (true);
create policy "Enable insert for authenticated users only" on public.visibility_condition_group_assignments as permissive for insert to authenticated
  with check (true);
create policy "Enable read access for all users" on public.visibility_condition_group_assignments as permissive for select to public
  using (true);
create policy "Enable update for authenticated users only" on public.visibility_condition_group_assignments as permissive for update to authenticated
  using (true);
create policy "Enable delete for authenticated users only" on public.visibility_condition_groups as permissive for delete to authenticated
  using (true);
create policy "Enable insert for authenticated users only" on public.visibility_condition_groups as permissive for insert to authenticated
  with check (true);
create policy "Enable read access for all users" on public.visibility_condition_groups as permissive for select to public
  using (true);
create policy "Enable update for authenticated users only" on public.visibility_condition_groups as permissive for update to authenticated
  using (true);
create policy "delete on work periods for auth" on public.work_periods as permissive for delete to authenticated
  using (true);
create policy "insert for auth users on work periods" on public.work_periods as permissive for insert to authenticated
  with check (true);
create policy "select for auth users on work periods" on public.work_periods as permissive for select to authenticated
  using (true);
create policy "update on workperiods for auth" on public.work_periods as permissive for update to authenticated
  using (true);
create policy "select zorgo ingredients for auth users" on public.zorgo_ingredients as permissive for select to authenticated
  using (true);
