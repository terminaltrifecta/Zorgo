drop policy "select item category for auth users" on "staging"."_category_item";

drop policy "select item status for auth users" on "staging"."_status_item";

drop policy "select order status for auth users" on "staging"."_status_order";

drop policy "select promotion type for auth user" on "staging"."_type_promotion";

drop policy "select item ingredients for auth users" on "staging"."ingredients_per_item";

drop policy "select ingredients for auth users" on "staging"."menu_ingredients";

drop policy "select menu items for auth users" on "staging"."menu_items";

drop policy "select mods for auth users" on "staging"."menu_modifications";

drop policy "allow select category mods on auth" on "staging"."modifications_per_category";

drop policy "allow select for franchise on auth" on "staging"."store_franchise";

drop policy "Enable read access for all users" on "staging"."store_locations";

revoke delete on table "staging"."_category_item" from "anon";

revoke insert on table "staging"."_category_item" from "anon";

revoke references on table "staging"."_category_item" from "anon";

revoke select on table "staging"."_category_item" from "anon";

revoke trigger on table "staging"."_category_item" from "anon";

revoke truncate on table "staging"."_category_item" from "anon";

revoke update on table "staging"."_category_item" from "anon";

revoke delete on table "staging"."_category_item" from "authenticated";

revoke insert on table "staging"."_category_item" from "authenticated";

revoke references on table "staging"."_category_item" from "authenticated";

revoke select on table "staging"."_category_item" from "authenticated";

revoke trigger on table "staging"."_category_item" from "authenticated";

revoke truncate on table "staging"."_category_item" from "authenticated";

revoke update on table "staging"."_category_item" from "authenticated";

revoke delete on table "staging"."_category_item" from "service_role";

revoke insert on table "staging"."_category_item" from "service_role";

revoke references on table "staging"."_category_item" from "service_role";

revoke select on table "staging"."_category_item" from "service_role";

revoke trigger on table "staging"."_category_item" from "service_role";

revoke truncate on table "staging"."_category_item" from "service_role";

revoke update on table "staging"."_category_item" from "service_role";

revoke delete on table "staging"."_inventory_units" from "anon";

revoke insert on table "staging"."_inventory_units" from "anon";

revoke references on table "staging"."_inventory_units" from "anon";

revoke select on table "staging"."_inventory_units" from "anon";

revoke trigger on table "staging"."_inventory_units" from "anon";

revoke truncate on table "staging"."_inventory_units" from "anon";

revoke update on table "staging"."_inventory_units" from "anon";

revoke delete on table "staging"."_inventory_units" from "authenticated";

revoke insert on table "staging"."_inventory_units" from "authenticated";

revoke references on table "staging"."_inventory_units" from "authenticated";

revoke select on table "staging"."_inventory_units" from "authenticated";

revoke trigger on table "staging"."_inventory_units" from "authenticated";

revoke truncate on table "staging"."_inventory_units" from "authenticated";

revoke update on table "staging"."_inventory_units" from "authenticated";

revoke delete on table "staging"."_inventory_units" from "service_role";

revoke insert on table "staging"."_inventory_units" from "service_role";

revoke references on table "staging"."_inventory_units" from "service_role";

revoke select on table "staging"."_inventory_units" from "service_role";

revoke trigger on table "staging"."_inventory_units" from "service_role";

revoke truncate on table "staging"."_inventory_units" from "service_role";

revoke update on table "staging"."_inventory_units" from "service_role";

revoke delete on table "staging"."_status_item" from "anon";

revoke insert on table "staging"."_status_item" from "anon";

revoke references on table "staging"."_status_item" from "anon";

revoke select on table "staging"."_status_item" from "anon";

revoke trigger on table "staging"."_status_item" from "anon";

revoke truncate on table "staging"."_status_item" from "anon";

revoke update on table "staging"."_status_item" from "anon";

revoke delete on table "staging"."_status_item" from "authenticated";

revoke insert on table "staging"."_status_item" from "authenticated";

revoke references on table "staging"."_status_item" from "authenticated";

revoke select on table "staging"."_status_item" from "authenticated";

revoke trigger on table "staging"."_status_item" from "authenticated";

revoke truncate on table "staging"."_status_item" from "authenticated";

revoke update on table "staging"."_status_item" from "authenticated";

revoke delete on table "staging"."_status_item" from "service_role";

revoke insert on table "staging"."_status_item" from "service_role";

revoke references on table "staging"."_status_item" from "service_role";

revoke select on table "staging"."_status_item" from "service_role";

revoke trigger on table "staging"."_status_item" from "service_role";

revoke truncate on table "staging"."_status_item" from "service_role";

revoke update on table "staging"."_status_item" from "service_role";

revoke delete on table "staging"."_status_order" from "anon";

revoke insert on table "staging"."_status_order" from "anon";

revoke references on table "staging"."_status_order" from "anon";

revoke select on table "staging"."_status_order" from "anon";

revoke trigger on table "staging"."_status_order" from "anon";

revoke truncate on table "staging"."_status_order" from "anon";

revoke update on table "staging"."_status_order" from "anon";

revoke delete on table "staging"."_status_order" from "authenticated";

revoke insert on table "staging"."_status_order" from "authenticated";

revoke references on table "staging"."_status_order" from "authenticated";

revoke select on table "staging"."_status_order" from "authenticated";

revoke trigger on table "staging"."_status_order" from "authenticated";

revoke truncate on table "staging"."_status_order" from "authenticated";

revoke update on table "staging"."_status_order" from "authenticated";

revoke delete on table "staging"."_status_order" from "service_role";

revoke insert on table "staging"."_status_order" from "service_role";

revoke references on table "staging"."_status_order" from "service_role";

revoke select on table "staging"."_status_order" from "service_role";

revoke trigger on table "staging"."_status_order" from "service_role";

revoke truncate on table "staging"."_status_order" from "service_role";

revoke update on table "staging"."_status_order" from "service_role";

revoke delete on table "staging"."_type_promotion" from "anon";

revoke insert on table "staging"."_type_promotion" from "anon";

revoke references on table "staging"."_type_promotion" from "anon";

revoke select on table "staging"."_type_promotion" from "anon";

revoke trigger on table "staging"."_type_promotion" from "anon";

revoke truncate on table "staging"."_type_promotion" from "anon";

revoke update on table "staging"."_type_promotion" from "anon";

revoke delete on table "staging"."_type_promotion" from "authenticated";

revoke insert on table "staging"."_type_promotion" from "authenticated";

revoke references on table "staging"."_type_promotion" from "authenticated";

revoke select on table "staging"."_type_promotion" from "authenticated";

revoke trigger on table "staging"."_type_promotion" from "authenticated";

revoke truncate on table "staging"."_type_promotion" from "authenticated";

revoke update on table "staging"."_type_promotion" from "authenticated";

revoke delete on table "staging"."_type_promotion" from "service_role";

revoke insert on table "staging"."_type_promotion" from "service_role";

revoke references on table "staging"."_type_promotion" from "service_role";

revoke select on table "staging"."_type_promotion" from "service_role";

revoke trigger on table "staging"."_type_promotion" from "service_role";

revoke truncate on table "staging"."_type_promotion" from "service_role";

revoke update on table "staging"."_type_promotion" from "service_role";

revoke delete on table "staging"."connection_test" from "anon";

revoke insert on table "staging"."connection_test" from "anon";

revoke references on table "staging"."connection_test" from "anon";

revoke select on table "staging"."connection_test" from "anon";

revoke trigger on table "staging"."connection_test" from "anon";

revoke truncate on table "staging"."connection_test" from "anon";

revoke update on table "staging"."connection_test" from "anon";

revoke delete on table "staging"."connection_test" from "authenticated";

revoke insert on table "staging"."connection_test" from "authenticated";

revoke references on table "staging"."connection_test" from "authenticated";

revoke select on table "staging"."connection_test" from "authenticated";

revoke trigger on table "staging"."connection_test" from "authenticated";

revoke truncate on table "staging"."connection_test" from "authenticated";

revoke update on table "staging"."connection_test" from "authenticated";

revoke delete on table "staging"."connection_test" from "service_role";

revoke insert on table "staging"."connection_test" from "service_role";

revoke references on table "staging"."connection_test" from "service_role";

revoke select on table "staging"."connection_test" from "service_role";

revoke trigger on table "staging"."connection_test" from "service_role";

revoke truncate on table "staging"."connection_test" from "service_role";

revoke update on table "staging"."connection_test" from "service_role";

revoke delete on table "staging"."ingredients_per_item" from "anon";

revoke insert on table "staging"."ingredients_per_item" from "anon";

revoke references on table "staging"."ingredients_per_item" from "anon";

revoke select on table "staging"."ingredients_per_item" from "anon";

revoke trigger on table "staging"."ingredients_per_item" from "anon";

revoke truncate on table "staging"."ingredients_per_item" from "anon";

revoke update on table "staging"."ingredients_per_item" from "anon";

revoke delete on table "staging"."ingredients_per_item" from "authenticated";

revoke insert on table "staging"."ingredients_per_item" from "authenticated";

revoke references on table "staging"."ingredients_per_item" from "authenticated";

revoke select on table "staging"."ingredients_per_item" from "authenticated";

revoke trigger on table "staging"."ingredients_per_item" from "authenticated";

revoke truncate on table "staging"."ingredients_per_item" from "authenticated";

revoke update on table "staging"."ingredients_per_item" from "authenticated";

revoke delete on table "staging"."ingredients_per_item" from "service_role";

revoke insert on table "staging"."ingredients_per_item" from "service_role";

revoke references on table "staging"."ingredients_per_item" from "service_role";

revoke select on table "staging"."ingredients_per_item" from "service_role";

revoke trigger on table "staging"."ingredients_per_item" from "service_role";

revoke truncate on table "staging"."ingredients_per_item" from "service_role";

revoke update on table "staging"."ingredients_per_item" from "service_role";

revoke delete on table "staging"."menu_ingredients" from "anon";

revoke insert on table "staging"."menu_ingredients" from "anon";

revoke references on table "staging"."menu_ingredients" from "anon";

revoke select on table "staging"."menu_ingredients" from "anon";

revoke trigger on table "staging"."menu_ingredients" from "anon";

revoke truncate on table "staging"."menu_ingredients" from "anon";

revoke update on table "staging"."menu_ingredients" from "anon";

revoke delete on table "staging"."menu_ingredients" from "authenticated";

revoke insert on table "staging"."menu_ingredients" from "authenticated";

revoke references on table "staging"."menu_ingredients" from "authenticated";

revoke select on table "staging"."menu_ingredients" from "authenticated";

revoke trigger on table "staging"."menu_ingredients" from "authenticated";

revoke truncate on table "staging"."menu_ingredients" from "authenticated";

revoke update on table "staging"."menu_ingredients" from "authenticated";

revoke delete on table "staging"."menu_ingredients" from "service_role";

revoke insert on table "staging"."menu_ingredients" from "service_role";

revoke references on table "staging"."menu_ingredients" from "service_role";

revoke select on table "staging"."menu_ingredients" from "service_role";

revoke trigger on table "staging"."menu_ingredients" from "service_role";

revoke truncate on table "staging"."menu_ingredients" from "service_role";

revoke update on table "staging"."menu_ingredients" from "service_role";

revoke delete on table "staging"."menu_items" from "anon";

revoke insert on table "staging"."menu_items" from "anon";

revoke references on table "staging"."menu_items" from "anon";

revoke select on table "staging"."menu_items" from "anon";

revoke trigger on table "staging"."menu_items" from "anon";

revoke truncate on table "staging"."menu_items" from "anon";

revoke update on table "staging"."menu_items" from "anon";

revoke delete on table "staging"."menu_items" from "authenticated";

revoke insert on table "staging"."menu_items" from "authenticated";

revoke references on table "staging"."menu_items" from "authenticated";

revoke select on table "staging"."menu_items" from "authenticated";

revoke trigger on table "staging"."menu_items" from "authenticated";

revoke truncate on table "staging"."menu_items" from "authenticated";

revoke update on table "staging"."menu_items" from "authenticated";

revoke delete on table "staging"."menu_items" from "service_role";

revoke insert on table "staging"."menu_items" from "service_role";

revoke references on table "staging"."menu_items" from "service_role";

revoke select on table "staging"."menu_items" from "service_role";

revoke trigger on table "staging"."menu_items" from "service_role";

revoke truncate on table "staging"."menu_items" from "service_role";

revoke update on table "staging"."menu_items" from "service_role";

revoke delete on table "staging"."menu_modifications" from "anon";

revoke insert on table "staging"."menu_modifications" from "anon";

revoke references on table "staging"."menu_modifications" from "anon";

revoke select on table "staging"."menu_modifications" from "anon";

revoke trigger on table "staging"."menu_modifications" from "anon";

revoke truncate on table "staging"."menu_modifications" from "anon";

revoke update on table "staging"."menu_modifications" from "anon";

revoke delete on table "staging"."menu_modifications" from "authenticated";

revoke insert on table "staging"."menu_modifications" from "authenticated";

revoke references on table "staging"."menu_modifications" from "authenticated";

revoke select on table "staging"."menu_modifications" from "authenticated";

revoke trigger on table "staging"."menu_modifications" from "authenticated";

revoke truncate on table "staging"."menu_modifications" from "authenticated";

revoke update on table "staging"."menu_modifications" from "authenticated";

revoke delete on table "staging"."menu_modifications" from "service_role";

revoke insert on table "staging"."menu_modifications" from "service_role";

revoke references on table "staging"."menu_modifications" from "service_role";

revoke select on table "staging"."menu_modifications" from "service_role";

revoke trigger on table "staging"."menu_modifications" from "service_role";

revoke truncate on table "staging"."menu_modifications" from "service_role";

revoke update on table "staging"."menu_modifications" from "service_role";

revoke delete on table "staging"."metrics_popularity" from "anon";

revoke insert on table "staging"."metrics_popularity" from "anon";

revoke references on table "staging"."metrics_popularity" from "anon";

revoke select on table "staging"."metrics_popularity" from "anon";

revoke trigger on table "staging"."metrics_popularity" from "anon";

revoke truncate on table "staging"."metrics_popularity" from "anon";

revoke update on table "staging"."metrics_popularity" from "anon";

revoke delete on table "staging"."metrics_popularity" from "authenticated";

revoke insert on table "staging"."metrics_popularity" from "authenticated";

revoke references on table "staging"."metrics_popularity" from "authenticated";

revoke select on table "staging"."metrics_popularity" from "authenticated";

revoke trigger on table "staging"."metrics_popularity" from "authenticated";

revoke truncate on table "staging"."metrics_popularity" from "authenticated";

revoke update on table "staging"."metrics_popularity" from "authenticated";

revoke delete on table "staging"."metrics_popularity" from "service_role";

revoke insert on table "staging"."metrics_popularity" from "service_role";

revoke references on table "staging"."metrics_popularity" from "service_role";

revoke select on table "staging"."metrics_popularity" from "service_role";

revoke trigger on table "staging"."metrics_popularity" from "service_role";

revoke truncate on table "staging"."metrics_popularity" from "service_role";

revoke update on table "staging"."metrics_popularity" from "service_role";

revoke delete on table "staging"."modifications_per_category" from "anon";

revoke insert on table "staging"."modifications_per_category" from "anon";

revoke references on table "staging"."modifications_per_category" from "anon";

revoke select on table "staging"."modifications_per_category" from "anon";

revoke trigger on table "staging"."modifications_per_category" from "anon";

revoke truncate on table "staging"."modifications_per_category" from "anon";

revoke update on table "staging"."modifications_per_category" from "anon";

revoke delete on table "staging"."modifications_per_category" from "authenticated";

revoke insert on table "staging"."modifications_per_category" from "authenticated";

revoke references on table "staging"."modifications_per_category" from "authenticated";

revoke select on table "staging"."modifications_per_category" from "authenticated";

revoke trigger on table "staging"."modifications_per_category" from "authenticated";

revoke truncate on table "staging"."modifications_per_category" from "authenticated";

revoke update on table "staging"."modifications_per_category" from "authenticated";

revoke delete on table "staging"."modifications_per_category" from "service_role";

revoke insert on table "staging"."modifications_per_category" from "service_role";

revoke references on table "staging"."modifications_per_category" from "service_role";

revoke select on table "staging"."modifications_per_category" from "service_role";

revoke trigger on table "staging"."modifications_per_category" from "service_role";

revoke truncate on table "staging"."modifications_per_category" from "service_role";

revoke update on table "staging"."modifications_per_category" from "service_role";

revoke delete on table "staging"."modifications_per_item" from "anon";

revoke insert on table "staging"."modifications_per_item" from "anon";

revoke references on table "staging"."modifications_per_item" from "anon";

revoke select on table "staging"."modifications_per_item" from "anon";

revoke trigger on table "staging"."modifications_per_item" from "anon";

revoke truncate on table "staging"."modifications_per_item" from "anon";

revoke update on table "staging"."modifications_per_item" from "anon";

revoke delete on table "staging"."modifications_per_item" from "authenticated";

revoke insert on table "staging"."modifications_per_item" from "authenticated";

revoke references on table "staging"."modifications_per_item" from "authenticated";

revoke select on table "staging"."modifications_per_item" from "authenticated";

revoke trigger on table "staging"."modifications_per_item" from "authenticated";

revoke truncate on table "staging"."modifications_per_item" from "authenticated";

revoke update on table "staging"."modifications_per_item" from "authenticated";

revoke delete on table "staging"."modifications_per_item" from "service_role";

revoke insert on table "staging"."modifications_per_item" from "service_role";

revoke references on table "staging"."modifications_per_item" from "service_role";

revoke select on table "staging"."modifications_per_item" from "service_role";

revoke trigger on table "staging"."modifications_per_item" from "service_role";

revoke truncate on table "staging"."modifications_per_item" from "service_role";

revoke update on table "staging"."modifications_per_item" from "service_role";

revoke delete on table "staging"."popularity" from "anon";

revoke insert on table "staging"."popularity" from "anon";

revoke references on table "staging"."popularity" from "anon";

revoke select on table "staging"."popularity" from "anon";

revoke trigger on table "staging"."popularity" from "anon";

revoke truncate on table "staging"."popularity" from "anon";

revoke update on table "staging"."popularity" from "anon";

revoke delete on table "staging"."popularity" from "authenticated";

revoke insert on table "staging"."popularity" from "authenticated";

revoke references on table "staging"."popularity" from "authenticated";

revoke select on table "staging"."popularity" from "authenticated";

revoke trigger on table "staging"."popularity" from "authenticated";

revoke truncate on table "staging"."popularity" from "authenticated";

revoke update on table "staging"."popularity" from "authenticated";

revoke delete on table "staging"."popularity" from "service_role";

revoke insert on table "staging"."popularity" from "service_role";

revoke references on table "staging"."popularity" from "service_role";

revoke select on table "staging"."popularity" from "service_role";

revoke trigger on table "staging"."popularity" from "service_role";

revoke truncate on table "staging"."popularity" from "service_role";

revoke update on table "staging"."popularity" from "service_role";

revoke delete on table "staging"."realtime_metrics" from "anon";

revoke insert on table "staging"."realtime_metrics" from "anon";

revoke references on table "staging"."realtime_metrics" from "anon";

revoke select on table "staging"."realtime_metrics" from "anon";

revoke trigger on table "staging"."realtime_metrics" from "anon";

revoke truncate on table "staging"."realtime_metrics" from "anon";

revoke update on table "staging"."realtime_metrics" from "anon";

revoke delete on table "staging"."realtime_metrics" from "authenticated";

revoke insert on table "staging"."realtime_metrics" from "authenticated";

revoke references on table "staging"."realtime_metrics" from "authenticated";

revoke select on table "staging"."realtime_metrics" from "authenticated";

revoke trigger on table "staging"."realtime_metrics" from "authenticated";

revoke truncate on table "staging"."realtime_metrics" from "authenticated";

revoke update on table "staging"."realtime_metrics" from "authenticated";

revoke delete on table "staging"."realtime_metrics" from "service_role";

revoke insert on table "staging"."realtime_metrics" from "service_role";

revoke references on table "staging"."realtime_metrics" from "service_role";

revoke select on table "staging"."realtime_metrics" from "service_role";

revoke trigger on table "staging"."realtime_metrics" from "service_role";

revoke truncate on table "staging"."realtime_metrics" from "service_role";

revoke update on table "staging"."realtime_metrics" from "service_role";

revoke delete on table "staging"."store_franchise" from "anon";

revoke insert on table "staging"."store_franchise" from "anon";

revoke references on table "staging"."store_franchise" from "anon";

revoke select on table "staging"."store_franchise" from "anon";

revoke trigger on table "staging"."store_franchise" from "anon";

revoke truncate on table "staging"."store_franchise" from "anon";

revoke update on table "staging"."store_franchise" from "anon";

revoke delete on table "staging"."store_franchise" from "authenticated";

revoke insert on table "staging"."store_franchise" from "authenticated";

revoke references on table "staging"."store_franchise" from "authenticated";

revoke select on table "staging"."store_franchise" from "authenticated";

revoke trigger on table "staging"."store_franchise" from "authenticated";

revoke truncate on table "staging"."store_franchise" from "authenticated";

revoke update on table "staging"."store_franchise" from "authenticated";

revoke delete on table "staging"."store_franchise" from "service_role";

revoke insert on table "staging"."store_franchise" from "service_role";

revoke references on table "staging"."store_franchise" from "service_role";

revoke select on table "staging"."store_franchise" from "service_role";

revoke trigger on table "staging"."store_franchise" from "service_role";

revoke truncate on table "staging"."store_franchise" from "service_role";

revoke update on table "staging"."store_franchise" from "service_role";

revoke delete on table "staging"."store_inventory" from "anon";

revoke insert on table "staging"."store_inventory" from "anon";

revoke references on table "staging"."store_inventory" from "anon";

revoke select on table "staging"."store_inventory" from "anon";

revoke trigger on table "staging"."store_inventory" from "anon";

revoke truncate on table "staging"."store_inventory" from "anon";

revoke update on table "staging"."store_inventory" from "anon";

revoke delete on table "staging"."store_inventory" from "authenticated";

revoke insert on table "staging"."store_inventory" from "authenticated";

revoke references on table "staging"."store_inventory" from "authenticated";

revoke select on table "staging"."store_inventory" from "authenticated";

revoke trigger on table "staging"."store_inventory" from "authenticated";

revoke truncate on table "staging"."store_inventory" from "authenticated";

revoke update on table "staging"."store_inventory" from "authenticated";

revoke delete on table "staging"."store_inventory" from "service_role";

revoke insert on table "staging"."store_inventory" from "service_role";

revoke references on table "staging"."store_inventory" from "service_role";

revoke select on table "staging"."store_inventory" from "service_role";

revoke trigger on table "staging"."store_inventory" from "service_role";

revoke truncate on table "staging"."store_inventory" from "service_role";

revoke update on table "staging"."store_inventory" from "service_role";

revoke delete on table "staging"."store_locations" from "anon";

revoke insert on table "staging"."store_locations" from "anon";

revoke references on table "staging"."store_locations" from "anon";

revoke select on table "staging"."store_locations" from "anon";

revoke trigger on table "staging"."store_locations" from "anon";

revoke truncate on table "staging"."store_locations" from "anon";

revoke update on table "staging"."store_locations" from "anon";

revoke delete on table "staging"."store_locations" from "authenticated";

revoke insert on table "staging"."store_locations" from "authenticated";

revoke references on table "staging"."store_locations" from "authenticated";

revoke select on table "staging"."store_locations" from "authenticated";

revoke trigger on table "staging"."store_locations" from "authenticated";

revoke truncate on table "staging"."store_locations" from "authenticated";

revoke update on table "staging"."store_locations" from "authenticated";

revoke delete on table "staging"."store_locations" from "service_role";

revoke insert on table "staging"."store_locations" from "service_role";

revoke references on table "staging"."store_locations" from "service_role";

revoke select on table "staging"."store_locations" from "service_role";

revoke trigger on table "staging"."store_locations" from "service_role";

revoke truncate on table "staging"."store_locations" from "service_role";

revoke update on table "staging"."store_locations" from "service_role";

alter table "staging"."ingredients_per_item" drop constraint "ingredients_per_item_ingredient_id_fkey";

alter table "staging"."ingredients_per_item" drop constraint "ingredients_per_item_item_id_fkey";

alter table "staging"."menu_ingredients" drop constraint "menu_ingredients_franchise_id_fkey";

alter table "staging"."menu_ingredients" drop constraint "menu_ingredients_supplier_id_fkey";

alter table "staging"."menu_items" drop constraint "menu_items_category_fkey";

alter table "staging"."menu_items" drop constraint "menu_items_franchise_id_fkey";

alter table "staging"."menu_items" drop constraint "menu_items_location_fkey";

alter table "staging"."menu_items" drop constraint "menu_items_status_fkey";

alter table "staging"."menu_modifications" drop constraint "menu_modifications_category_fkey";

alter table "staging"."menu_modifications" drop constraint "menu_modifications_item_fkey";

alter table "staging"."menu_modifications" drop constraint "menu_modifications_location_fkey";

alter table "staging"."modifications_per_category" drop constraint "modifications_per_category_category_id_fkey";

alter table "staging"."_category_item" drop constraint "category_category_id_key";

alter table "staging"."modifications_per_category" drop constraint "modifications_per_category_modification_id_fkey";

alter table "staging"."modifications_per_item" drop constraint "modifications_per_item_item_id_fkey";

alter table "staging"."modifications_per_item" drop constraint "modifications_per_item_modification_id_fkey";

alter table "staging"."promotions" drop constraint "check_franchise_or_location";

alter table "staging"."store_franchise" drop constraint "store_franchise_selected_receipt_id_fkey";

alter table "staging"."store_inventory" drop constraint "store_inventory_franchise_id_fkey";

alter table "staging"."store_inventory" drop constraint "store_inventory_ingredient_id_fkey";

alter table "staging"."store_inventory" drop constraint "store_inventory_location_id_fkey";

alter table "staging"."store_inventory" drop constraint "store_inventory_unit_measurement_id_fkey";

alter table "staging"."employees" drop constraint "employees_location_id_fkey";

alter table "staging"."ordered_items" drop constraint "ordered_items_item_id_fkey";

alter table "staging"."ordered_modifications" drop constraint "ordered_modifications_mod_fkey";

alter table "staging"."orders" drop constraint "orders_location_id_fkey";

alter table "staging"."orders" drop constraint "orders_status_id_fkey";

alter table "staging"."_category_item" drop constraint "category_pkey";

alter table "staging"."_inventory_units" drop constraint "inventory_units_pkey";

alter table "staging"."_status_item" drop constraint "_status_item_pkey";

alter table "staging"."_status_order" drop constraint "status_pkey";

alter table "staging"."_type_promotion" drop constraint "promotion_types_pkey";

alter table "staging"."connection_test" drop constraint "connection_test_pkey";

alter table "staging"."ingredients_per_item" drop constraint "ingredients_per_item_pkey";

alter table "staging"."menu_ingredients" drop constraint "menu_ingredients_pkey";

alter table "staging"."menu_items" drop constraint "items_pkey";

alter table "staging"."menu_modifications" drop constraint "modifications_pkey";

alter table "staging"."metrics_popularity" drop constraint "metrics_popularity_pkey";

alter table "staging"."modifications_per_category" drop constraint "modifications_per_category_pkey";

alter table "staging"."modifications_per_item" drop constraint "modifications_per_item_pkey";

alter table "staging"."popularity" drop constraint "popularity_pkey";

alter table "staging"."realtime_metrics" drop constraint "realtime_metrics_pkey";

alter table "staging"."store_franchise" drop constraint "franchise_pkey";

alter table "staging"."store_inventory" drop constraint "store_inventory_pkey";

alter table "staging"."store_locations" drop constraint "locations_pkey";

drop index if exists "staging"."connection_test_pkey";

drop index if exists "staging"."metrics_popularity_pkey";

drop index if exists "staging"."popularity_pkey";

drop index if exists "staging"."promotion_types_pkey";

drop index if exists "staging"."realtime_metrics_pkey";

drop index if exists "staging"."_status_item_pkey";

drop index if exists "staging"."category_category_id_key";

drop index if exists "staging"."category_pkey";

drop index if exists "staging"."franchise_pkey";

drop index if exists "staging"."ingredients_per_item_pkey";

drop index if exists "staging"."inventory_units_pkey";

drop index if exists "staging"."items_franchise_id_idx";

drop index if exists "staging"."items_pkey";

drop index if exists "staging"."locations_franchise_id_idx";

drop index if exists "staging"."locations_pkey";

drop index if exists "staging"."menu_ingredients_pkey";

drop index if exists "staging"."modifications_per_category_pkey";

drop index if exists "staging"."modifications_per_item_pkey";

drop index if exists "staging"."modifications_pkey";

drop index if exists "staging"."status_pkey";

drop index if exists "staging"."store_inventory_pkey";

drop table "staging"."_category_item";

drop table "staging"."_inventory_units";

drop table "staging"."_status_item";

drop table "staging"."_status_order";

drop table "staging"."_type_promotion";

drop table "staging"."connection_test";

drop table "staging"."ingredients_per_item";

drop table "staging"."menu_ingredients";

drop table "staging"."menu_items";

drop table "staging"."menu_modifications";

drop table "staging"."metrics_popularity";

drop table "staging"."modifications_per_category";

drop table "staging"."modifications_per_item";

drop table "staging"."popularity";

drop table "staging"."realtime_metrics";

drop table "staging"."store_franchise";

drop table "staging"."store_inventory";

drop table "staging"."store_locations";

create table "staging"."categories" (
    "category_id" bigint generated by default as identity not null,
    "name" text not null,
    "franchise_id" bigint
);


alter table "staging"."categories" enable row level security;

create table "staging"."category_modifications" (
    "category_id" bigint not null,
    "modification_id" bigint not null
);


alter table "staging"."category_modifications" enable row level security;

create table "staging"."component_ingredients" (
    "component_id" bigint not null,
    "ingredient_id" bigint not null
);


alter table "staging"."component_ingredients" enable row level security;

create table "staging"."components" (
    "component_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."components" enable row level security;

create table "staging"."franchises" (
    "franchise_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."franchises" enable row level security;

create table "staging"."ingredients" (
    "ingredient_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."ingredients" enable row level security;

create table "staging"."inventory" (
    "franchise_id" bigint not null,
    "location_id" bigint not null,
    "ingredient_id" bigint not null,
    "unit_measurement_id" bigint,
    "time_measured" timestamp with time zone not null,
    "quantity" bigint
);


alter table "staging"."inventory" enable row level security;

create table "staging"."inventory_units" (
    "unit_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."inventory_units" enable row level security;

create table "staging"."item_components" (
    "item_id" bigint generated by default as identity not null,
    "component_id" bigint not null
);


alter table "staging"."item_components" enable row level security;

create table "staging"."item_ingredients" (
    "item_id" bigint not null,
    "ingredient_id" bigint not null,
    "grams" double precision
);


alter table "staging"."item_ingredients" enable row level security;

create table "staging"."item_modifications" (
    "item_id" bigint not null,
    "modification_id" bigint not null
);


alter table "staging"."item_modifications" enable row level security;

create table "staging"."item_statuses" (
    "status_id" bigint not null,
    "status" text not null
);


alter table "staging"."item_statuses" enable row level security;

create table "staging"."items" (
    "item_id" bigint generated by default as identity not null,
    "franchise_id" bigint not null,
    "name" text not null,
    "price" numeric not null,
    "status_id" bigint not null,
    "category_id" integer,
    "location_id" bigint
);


alter table "staging"."items" enable row level security;

create table "staging"."locations" (
    "location_id" bigint generated by default as identity not null,
    "location" geography not null,
    "franchise_id" bigint not null,
    "location_name" text,
    "user_id" uuid,
    "force_close" boolean not null default false,
    "stripe_account_id" text
);


alter table "staging"."locations" enable row level security;

create table "staging"."modifications" (
    "modification_id" bigint generated by default as identity not null,
    "name" text not null,
    "price" bigint not null,
    "franchise_id" bigint
);


alter table "staging"."modifications" enable row level security;

create table "staging"."order_statuses" (
    "status_id" smallint generated by default as identity not null,
    "status" text not null
);


alter table "staging"."order_statuses" enable row level security;

create table "staging"."order_types" (
    "order_type_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."order_types" enable row level security;

create table "staging"."receipt_templates" (
    "receipt_template_id" bigint generated by default as identity not null,
    "name" text not null
);


alter table "staging"."receipt_templates" enable row level security;

alter table "staging"."customers" drop column "points";

alter table "staging"."promotions" drop column "customer_id";

alter table "staging"."promotions" drop column "end_date";

alter table "staging"."promotions" drop column "promotion_type_id";

alter table "staging"."promotions" drop column "start_date";

alter table "staging"."promotions" add column "category_id" bigint;

alter table "staging"."promotions" add column "discount_applies_to" bigint;

alter table "staging"."promotions" add column "is_active" boolean default true;

alter table "staging"."promotions" add column "is_automatic" boolean default false;

alter table "staging"."promotions" add column "is_stackable" boolean default false;

alter table "staging"."promotions" add column "min_value" double precision default 1;

alter table "staging"."promotions" add column "minimum_value_type" text not null;

alter table "staging"."promotions" add column "promo_code" text;

alter table "staging"."promotions" add column "promotion_type" text not null;

alter table "staging"."promotions" add column "schedule_type" text not null default 'always'::text;

alter table "staging"."promotions" add column "schedule_value" text;

alter table "staging"."promotions" alter column "franchise_id" set not null;

alter table "staging"."promotions" alter column "franchise_id" set data type bigint using "franchise_id"::bigint;

alter table "staging"."promotions" alter column "item_id" set data type bigint using "item_id"::bigint;

alter table "staging"."promotions" alter column "location_id" set data type bigint using "location_id"::bigint;

alter table "staging"."receipts" drop column "footer_promo_text";

alter table "staging"."receipts" add column "footer_text" text;

alter table "staging"."receipts" add column "header_text" text;

CREATE UNIQUE INDEX component_ingredients_pkey ON staging.component_ingredients USING btree (component_id, ingredient_id);

CREATE UNIQUE INDEX components_component_id_key ON staging.components USING btree (component_id);

CREATE UNIQUE INDEX components_pkey ON staging.components USING btree (component_id);

CREATE UNIQUE INDEX item_components_pkey ON staging.item_components USING btree (item_id, component_id);

CREATE UNIQUE INDEX order_types_pkey ON staging.order_types USING btree (order_type_id);

CREATE INDEX promotions_active_idx ON staging.promotions USING btree (is_active) WHERE (is_active = true);

CREATE INDEX promotions_category_id_idx ON staging.promotions USING btree (category_id) WHERE (category_id IS NOT NULL);

CREATE INDEX promotions_franchise_id_idx ON staging.promotions USING btree (franchise_id);

CREATE INDEX promotions_item_id_idx ON staging.promotions USING btree (item_id) WHERE (item_id IS NOT NULL);

CREATE INDEX promotions_location_id_idx ON staging.promotions USING btree (location_id);

CREATE INDEX promotions_promo_code_idx ON staging.promotions USING btree (promo_code) WHERE (promo_code IS NOT NULL);

CREATE UNIQUE INDEX receipt_templates_pkey ON staging.receipt_templates USING btree (receipt_template_id);

CREATE UNIQUE INDEX _status_item_pkey ON staging.item_statuses USING btree (status_id);

CREATE UNIQUE INDEX category_category_id_key ON staging.categories USING btree (category_id);

CREATE UNIQUE INDEX category_pkey ON staging.categories USING btree (category_id);

CREATE UNIQUE INDEX franchise_pkey ON staging.franchises USING btree (franchise_id);

CREATE UNIQUE INDEX ingredients_per_item_pkey ON staging.item_ingredients USING btree (item_id, ingredient_id);

CREATE UNIQUE INDEX inventory_units_pkey ON staging.inventory_units USING btree (unit_id);

CREATE INDEX items_franchise_id_idx ON staging.items USING btree (franchise_id);

CREATE UNIQUE INDEX items_pkey ON staging.items USING btree (item_id);

CREATE INDEX locations_franchise_id_idx ON staging.locations USING btree (franchise_id);

CREATE UNIQUE INDEX locations_pkey ON staging.locations USING btree (location_id);

CREATE UNIQUE INDEX menu_ingredients_pkey ON staging.ingredients USING btree (ingredient_id);

CREATE UNIQUE INDEX modifications_per_category_pkey ON staging.category_modifications USING btree (category_id, modification_id);

CREATE UNIQUE INDEX modifications_per_item_pkey ON staging.item_modifications USING btree (item_id, modification_id);

CREATE UNIQUE INDEX modifications_pkey ON staging.modifications USING btree (modification_id);

CREATE UNIQUE INDEX status_pkey ON staging.order_statuses USING btree (status_id);

CREATE UNIQUE INDEX store_inventory_pkey ON staging.inventory USING btree (location_id, time_measured);

alter table "staging"."categories" add constraint "category_pkey" PRIMARY KEY using index "category_pkey";

alter table "staging"."category_modifications" add constraint "modifications_per_category_pkey" PRIMARY KEY using index "modifications_per_category_pkey";

alter table "staging"."component_ingredients" add constraint "component_ingredients_pkey" PRIMARY KEY using index "component_ingredients_pkey";

alter table "staging"."components" add constraint "components_pkey" PRIMARY KEY using index "components_pkey";

alter table "staging"."franchises" add constraint "franchise_pkey" PRIMARY KEY using index "franchise_pkey";

alter table "staging"."ingredients" add constraint "menu_ingredients_pkey" PRIMARY KEY using index "menu_ingredients_pkey";

alter table "staging"."inventory" add constraint "store_inventory_pkey" PRIMARY KEY using index "store_inventory_pkey";

alter table "staging"."inventory_units" add constraint "inventory_units_pkey" PRIMARY KEY using index "inventory_units_pkey";

alter table "staging"."item_components" add constraint "item_components_pkey" PRIMARY KEY using index "item_components_pkey";

alter table "staging"."item_ingredients" add constraint "ingredients_per_item_pkey" PRIMARY KEY using index "ingredients_per_item_pkey";

alter table "staging"."item_modifications" add constraint "modifications_per_item_pkey" PRIMARY KEY using index "modifications_per_item_pkey";

alter table "staging"."item_statuses" add constraint "_status_item_pkey" PRIMARY KEY using index "_status_item_pkey";

alter table "staging"."items" add constraint "items_pkey" PRIMARY KEY using index "items_pkey";

alter table "staging"."locations" add constraint "locations_pkey" PRIMARY KEY using index "locations_pkey";

alter table "staging"."modifications" add constraint "modifications_pkey" PRIMARY KEY using index "modifications_pkey";

alter table "staging"."order_statuses" add constraint "status_pkey" PRIMARY KEY using index "status_pkey";

alter table "staging"."order_types" add constraint "order_types_pkey" PRIMARY KEY using index "order_types_pkey";

alter table "staging"."receipt_templates" add constraint "receipt_templates_pkey" PRIMARY KEY using index "receipt_templates_pkey";

alter table "staging"."categories" add constraint "category_category_id_key" UNIQUE using index "category_category_id_key";

alter table "staging"."category_modifications" add constraint "modifications_per_category_category_id_fkey" FOREIGN KEY (category_id) REFERENCES staging.categories(category_id) not valid;

alter table "staging"."category_modifications" validate constraint "modifications_per_category_category_id_fkey";

alter table "staging"."category_modifications" add constraint "modifications_per_category_modification_id_fkey" FOREIGN KEY (modification_id) REFERENCES staging.modifications(modification_id) not valid;

alter table "staging"."category_modifications" validate constraint "modifications_per_category_modification_id_fkey";

alter table "staging"."component_ingredients" add constraint "component_ingredients_component_id_fkey" FOREIGN KEY (component_id) REFERENCES staging.components(component_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."component_ingredients" validate constraint "component_ingredients_component_id_fkey";

alter table "staging"."component_ingredients" add constraint "component_ingredients_ingredient_id_fkey" FOREIGN KEY (ingredient_id) REFERENCES staging.ingredients(ingredient_id) not valid;

alter table "staging"."component_ingredients" validate constraint "component_ingredients_ingredient_id_fkey";

alter table "staging"."components" add constraint "components_component_id_key" UNIQUE using index "components_component_id_key";

alter table "staging"."inventory" add constraint "store_inventory_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES staging.franchises(franchise_id) not valid;

alter table "staging"."inventory" validate constraint "store_inventory_franchise_id_fkey";

alter table "staging"."inventory" add constraint "store_inventory_ingredient_id_fkey" FOREIGN KEY (ingredient_id) REFERENCES staging.ingredients(ingredient_id) not valid;

alter table "staging"."inventory" validate constraint "store_inventory_ingredient_id_fkey";

alter table "staging"."inventory" add constraint "store_inventory_location_id_fkey" FOREIGN KEY (location_id) REFERENCES staging.locations(location_id) not valid;

alter table "staging"."inventory" validate constraint "store_inventory_location_id_fkey";

alter table "staging"."inventory" add constraint "store_inventory_unit_measurement_id_fkey" FOREIGN KEY (unit_measurement_id) REFERENCES staging.inventory_units(unit_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."inventory" validate constraint "store_inventory_unit_measurement_id_fkey";

alter table "staging"."item_components" add constraint "item_components_component_id_fkey" FOREIGN KEY (component_id) REFERENCES staging.components(component_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."item_components" validate constraint "item_components_component_id_fkey";

alter table "staging"."item_components" add constraint "item_components_item_id_fkey" FOREIGN KEY (item_id) REFERENCES staging.items(item_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."item_components" validate constraint "item_components_item_id_fkey";

alter table "staging"."item_ingredients" add constraint "ingredients_per_item_ingredient_id_fkey" FOREIGN KEY (ingredient_id) REFERENCES staging.ingredients(ingredient_id) not valid;

alter table "staging"."item_ingredients" validate constraint "ingredients_per_item_ingredient_id_fkey";

alter table "staging"."item_ingredients" add constraint "ingredients_per_item_item_id_fkey" FOREIGN KEY (item_id) REFERENCES staging.items(item_id) not valid;

alter table "staging"."item_ingredients" validate constraint "ingredients_per_item_item_id_fkey";

alter table "staging"."item_modifications" add constraint "modifications_per_item_item_id_fkey" FOREIGN KEY (item_id) REFERENCES staging.items(item_id) not valid;

alter table "staging"."item_modifications" validate constraint "modifications_per_item_item_id_fkey";

alter table "staging"."item_modifications" add constraint "modifications_per_item_modification_id_fkey" FOREIGN KEY (modification_id) REFERENCES staging.modifications(modification_id) not valid;

alter table "staging"."item_modifications" validate constraint "modifications_per_item_modification_id_fkey";

alter table "staging"."items" add constraint "menu_items_category_fkey" FOREIGN KEY (category_id) REFERENCES staging.categories(category_id) not valid;

alter table "staging"."items" validate constraint "menu_items_category_fkey";

alter table "staging"."items" add constraint "menu_items_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES staging.franchises(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."items" validate constraint "menu_items_franchise_id_fkey";

alter table "staging"."items" add constraint "menu_items_location_fkey" FOREIGN KEY (location_id) REFERENCES staging.locations(location_id) not valid;

alter table "staging"."items" validate constraint "menu_items_location_fkey";

alter table "staging"."items" add constraint "menu_items_status_fkey" FOREIGN KEY (status_id) REFERENCES staging.item_statuses(status_id) not valid;

alter table "staging"."items" validate constraint "menu_items_status_fkey";

alter table "staging"."modifications" add constraint "modifications_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES staging.franchises(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."modifications" validate constraint "modifications_franchise_id_fkey";

alter table "staging"."promotions" add constraint "check_discount_positive" CHECK ((discount_value > (0)::double precision)) not valid;

alter table "staging"."promotions" validate constraint "check_discount_positive";

alter table "staging"."promotions" add constraint "check_percentage_limit" CHECK (((promotion_type <> 'percentage'::text) OR (discount_value <= (100)::double precision))) not valid;

alter table "staging"."promotions" validate constraint "check_percentage_limit";

alter table "staging"."promotions" add constraint "check_promo_code_required" CHECK (((is_automatic = true) OR ((promo_code IS NOT NULL) AND (promo_code <> ''::text)))) not valid;

alter table "staging"."promotions" validate constraint "check_promo_code_required";

alter table "staging"."promotions" add constraint "check_single_scope" CHECK (((item_id IS NULL) OR (category_id IS NULL))) not valid;

alter table "staging"."promotions" validate constraint "check_single_scope";

alter table "staging"."promotions" add constraint "promotions_category_id_fkey" FOREIGN KEY (category_id) REFERENCES staging.categories(category_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."promotions" validate constraint "promotions_category_id_fkey";

alter table "staging"."promotions" add constraint "promotions_discount_applies_to_fkey" FOREIGN KEY (discount_applies_to) REFERENCES staging.promotions(id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."promotions" validate constraint "promotions_discount_applies_to_fkey";

alter table "staging"."promotions" add constraint "promotions_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES staging.franchises(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."promotions" validate constraint "promotions_franchise_id_fkey";

alter table "staging"."promotions" add constraint "promotions_item_id_fkey" FOREIGN KEY (item_id) REFERENCES staging.items(item_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."promotions" validate constraint "promotions_item_id_fkey";

alter table "staging"."promotions" add constraint "promotions_location_id_fkey" FOREIGN KEY (location_id) REFERENCES staging.locations(location_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."promotions" validate constraint "promotions_location_id_fkey";

alter table "staging"."promotions" add constraint "promotions_minimum_value_type_check" CHECK ((minimum_value_type = ANY (ARRAY['dollars'::text, 'quantity'::text, 'points'::text]))) not valid;

alter table "staging"."promotions" validate constraint "promotions_minimum_value_type_check";

alter table "staging"."promotions" add constraint "promotions_promotion_type_check" CHECK ((promotion_type = ANY (ARRAY['percentage'::text, 'fixed'::text]))) not valid;

alter table "staging"."promotions" validate constraint "promotions_promotion_type_check";

alter table "staging"."employees" add constraint "employees_location_id_fkey" FOREIGN KEY (location_id) REFERENCES staging.locations(location_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."employees" validate constraint "employees_location_id_fkey";

alter table "staging"."ordered_items" add constraint "ordered_items_item_id_fkey" FOREIGN KEY (item_id) REFERENCES staging.items(item_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."ordered_items" validate constraint "ordered_items_item_id_fkey";

alter table "staging"."ordered_modifications" add constraint "ordered_modifications_mod_fkey" FOREIGN KEY (modification_id) REFERENCES staging.modifications(modification_id) not valid;

alter table "staging"."ordered_modifications" validate constraint "ordered_modifications_mod_fkey";

alter table "staging"."orders" add constraint "orders_location_id_fkey" FOREIGN KEY (location_id) REFERENCES staging.locations(location_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "staging"."orders" validate constraint "orders_location_id_fkey";

alter table "staging"."orders" add constraint "orders_status_id_fkey" FOREIGN KEY (status_id) REFERENCES staging.order_statuses(status_id) not valid;

alter table "staging"."orders" validate constraint "orders_status_id_fkey";

grant delete on table "staging"."categories" to "anon";

grant insert on table "staging"."categories" to "anon";

grant references on table "staging"."categories" to "anon";

grant select on table "staging"."categories" to "anon";

grant trigger on table "staging"."categories" to "anon";

grant truncate on table "staging"."categories" to "anon";

grant update on table "staging"."categories" to "anon";

grant delete on table "staging"."categories" to "authenticated";

grant insert on table "staging"."categories" to "authenticated";

grant references on table "staging"."categories" to "authenticated";

grant select on table "staging"."categories" to "authenticated";

grant trigger on table "staging"."categories" to "authenticated";

grant truncate on table "staging"."categories" to "authenticated";

grant update on table "staging"."categories" to "authenticated";

grant delete on table "staging"."categories" to "service_role";

grant insert on table "staging"."categories" to "service_role";

grant references on table "staging"."categories" to "service_role";

grant select on table "staging"."categories" to "service_role";

grant trigger on table "staging"."categories" to "service_role";

grant truncate on table "staging"."categories" to "service_role";

grant update on table "staging"."categories" to "service_role";

grant delete on table "staging"."category_modifications" to "anon";

grant insert on table "staging"."category_modifications" to "anon";

grant references on table "staging"."category_modifications" to "anon";

grant select on table "staging"."category_modifications" to "anon";

grant trigger on table "staging"."category_modifications" to "anon";

grant truncate on table "staging"."category_modifications" to "anon";

grant update on table "staging"."category_modifications" to "anon";

grant delete on table "staging"."category_modifications" to "authenticated";

grant insert on table "staging"."category_modifications" to "authenticated";

grant references on table "staging"."category_modifications" to "authenticated";

grant select on table "staging"."category_modifications" to "authenticated";

grant trigger on table "staging"."category_modifications" to "authenticated";

grant truncate on table "staging"."category_modifications" to "authenticated";

grant update on table "staging"."category_modifications" to "authenticated";

grant delete on table "staging"."category_modifications" to "service_role";

grant insert on table "staging"."category_modifications" to "service_role";

grant references on table "staging"."category_modifications" to "service_role";

grant select on table "staging"."category_modifications" to "service_role";

grant trigger on table "staging"."category_modifications" to "service_role";

grant truncate on table "staging"."category_modifications" to "service_role";

grant update on table "staging"."category_modifications" to "service_role";

grant delete on table "staging"."component_ingredients" to "anon";

grant insert on table "staging"."component_ingredients" to "anon";

grant references on table "staging"."component_ingredients" to "anon";

grant select on table "staging"."component_ingredients" to "anon";

grant trigger on table "staging"."component_ingredients" to "anon";

grant truncate on table "staging"."component_ingredients" to "anon";

grant update on table "staging"."component_ingredients" to "anon";

grant delete on table "staging"."component_ingredients" to "authenticated";

grant insert on table "staging"."component_ingredients" to "authenticated";

grant references on table "staging"."component_ingredients" to "authenticated";

grant select on table "staging"."component_ingredients" to "authenticated";

grant trigger on table "staging"."component_ingredients" to "authenticated";

grant truncate on table "staging"."component_ingredients" to "authenticated";

grant update on table "staging"."component_ingredients" to "authenticated";

grant delete on table "staging"."component_ingredients" to "service_role";

grant insert on table "staging"."component_ingredients" to "service_role";

grant references on table "staging"."component_ingredients" to "service_role";

grant select on table "staging"."component_ingredients" to "service_role";

grant trigger on table "staging"."component_ingredients" to "service_role";

grant truncate on table "staging"."component_ingredients" to "service_role";

grant update on table "staging"."component_ingredients" to "service_role";

grant delete on table "staging"."components" to "anon";

grant insert on table "staging"."components" to "anon";

grant references on table "staging"."components" to "anon";

grant select on table "staging"."components" to "anon";

grant trigger on table "staging"."components" to "anon";

grant truncate on table "staging"."components" to "anon";

grant update on table "staging"."components" to "anon";

grant delete on table "staging"."components" to "authenticated";

grant insert on table "staging"."components" to "authenticated";

grant references on table "staging"."components" to "authenticated";

grant select on table "staging"."components" to "authenticated";

grant trigger on table "staging"."components" to "authenticated";

grant truncate on table "staging"."components" to "authenticated";

grant update on table "staging"."components" to "authenticated";

grant delete on table "staging"."components" to "service_role";

grant insert on table "staging"."components" to "service_role";

grant references on table "staging"."components" to "service_role";

grant select on table "staging"."components" to "service_role";

grant trigger on table "staging"."components" to "service_role";

grant truncate on table "staging"."components" to "service_role";

grant update on table "staging"."components" to "service_role";

grant delete on table "staging"."franchises" to "anon";

grant insert on table "staging"."franchises" to "anon";

grant references on table "staging"."franchises" to "anon";

grant select on table "staging"."franchises" to "anon";

grant trigger on table "staging"."franchises" to "anon";

grant truncate on table "staging"."franchises" to "anon";

grant update on table "staging"."franchises" to "anon";

grant delete on table "staging"."franchises" to "authenticated";

grant insert on table "staging"."franchises" to "authenticated";

grant references on table "staging"."franchises" to "authenticated";

grant select on table "staging"."franchises" to "authenticated";

grant trigger on table "staging"."franchises" to "authenticated";

grant truncate on table "staging"."franchises" to "authenticated";

grant update on table "staging"."franchises" to "authenticated";

grant delete on table "staging"."franchises" to "service_role";

grant insert on table "staging"."franchises" to "service_role";

grant references on table "staging"."franchises" to "service_role";

grant select on table "staging"."franchises" to "service_role";

grant trigger on table "staging"."franchises" to "service_role";

grant truncate on table "staging"."franchises" to "service_role";

grant update on table "staging"."franchises" to "service_role";

grant delete on table "staging"."ingredients" to "anon";

grant insert on table "staging"."ingredients" to "anon";

grant references on table "staging"."ingredients" to "anon";

grant select on table "staging"."ingredients" to "anon";

grant trigger on table "staging"."ingredients" to "anon";

grant truncate on table "staging"."ingredients" to "anon";

grant update on table "staging"."ingredients" to "anon";

grant delete on table "staging"."ingredients" to "authenticated";

grant insert on table "staging"."ingredients" to "authenticated";

grant references on table "staging"."ingredients" to "authenticated";

grant select on table "staging"."ingredients" to "authenticated";

grant trigger on table "staging"."ingredients" to "authenticated";

grant truncate on table "staging"."ingredients" to "authenticated";

grant update on table "staging"."ingredients" to "authenticated";

grant delete on table "staging"."ingredients" to "service_role";

grant insert on table "staging"."ingredients" to "service_role";

grant references on table "staging"."ingredients" to "service_role";

grant select on table "staging"."ingredients" to "service_role";

grant trigger on table "staging"."ingredients" to "service_role";

grant truncate on table "staging"."ingredients" to "service_role";

grant update on table "staging"."ingredients" to "service_role";

grant delete on table "staging"."inventory" to "anon";

grant insert on table "staging"."inventory" to "anon";

grant references on table "staging"."inventory" to "anon";

grant select on table "staging"."inventory" to "anon";

grant trigger on table "staging"."inventory" to "anon";

grant truncate on table "staging"."inventory" to "anon";

grant update on table "staging"."inventory" to "anon";

grant delete on table "staging"."inventory" to "authenticated";

grant insert on table "staging"."inventory" to "authenticated";

grant references on table "staging"."inventory" to "authenticated";

grant select on table "staging"."inventory" to "authenticated";

grant trigger on table "staging"."inventory" to "authenticated";

grant truncate on table "staging"."inventory" to "authenticated";

grant update on table "staging"."inventory" to "authenticated";

grant delete on table "staging"."inventory" to "service_role";

grant insert on table "staging"."inventory" to "service_role";

grant references on table "staging"."inventory" to "service_role";

grant select on table "staging"."inventory" to "service_role";

grant trigger on table "staging"."inventory" to "service_role";

grant truncate on table "staging"."inventory" to "service_role";

grant update on table "staging"."inventory" to "service_role";

grant delete on table "staging"."inventory_units" to "anon";

grant insert on table "staging"."inventory_units" to "anon";

grant references on table "staging"."inventory_units" to "anon";

grant select on table "staging"."inventory_units" to "anon";

grant trigger on table "staging"."inventory_units" to "anon";

grant truncate on table "staging"."inventory_units" to "anon";

grant update on table "staging"."inventory_units" to "anon";

grant delete on table "staging"."inventory_units" to "authenticated";

grant insert on table "staging"."inventory_units" to "authenticated";

grant references on table "staging"."inventory_units" to "authenticated";

grant select on table "staging"."inventory_units" to "authenticated";

grant trigger on table "staging"."inventory_units" to "authenticated";

grant truncate on table "staging"."inventory_units" to "authenticated";

grant update on table "staging"."inventory_units" to "authenticated";

grant delete on table "staging"."inventory_units" to "service_role";

grant insert on table "staging"."inventory_units" to "service_role";

grant references on table "staging"."inventory_units" to "service_role";

grant select on table "staging"."inventory_units" to "service_role";

grant trigger on table "staging"."inventory_units" to "service_role";

grant truncate on table "staging"."inventory_units" to "service_role";

grant update on table "staging"."inventory_units" to "service_role";

grant delete on table "staging"."item_components" to "anon";

grant insert on table "staging"."item_components" to "anon";

grant references on table "staging"."item_components" to "anon";

grant select on table "staging"."item_components" to "anon";

grant trigger on table "staging"."item_components" to "anon";

grant truncate on table "staging"."item_components" to "anon";

grant update on table "staging"."item_components" to "anon";

grant delete on table "staging"."item_components" to "authenticated";

grant insert on table "staging"."item_components" to "authenticated";

grant references on table "staging"."item_components" to "authenticated";

grant select on table "staging"."item_components" to "authenticated";

grant trigger on table "staging"."item_components" to "authenticated";

grant truncate on table "staging"."item_components" to "authenticated";

grant update on table "staging"."item_components" to "authenticated";

grant delete on table "staging"."item_components" to "service_role";

grant insert on table "staging"."item_components" to "service_role";

grant references on table "staging"."item_components" to "service_role";

grant select on table "staging"."item_components" to "service_role";

grant trigger on table "staging"."item_components" to "service_role";

grant truncate on table "staging"."item_components" to "service_role";

grant update on table "staging"."item_components" to "service_role";

grant delete on table "staging"."item_ingredients" to "anon";

grant insert on table "staging"."item_ingredients" to "anon";

grant references on table "staging"."item_ingredients" to "anon";

grant select on table "staging"."item_ingredients" to "anon";

grant trigger on table "staging"."item_ingredients" to "anon";

grant truncate on table "staging"."item_ingredients" to "anon";

grant update on table "staging"."item_ingredients" to "anon";

grant delete on table "staging"."item_ingredients" to "authenticated";

grant insert on table "staging"."item_ingredients" to "authenticated";

grant references on table "staging"."item_ingredients" to "authenticated";

grant select on table "staging"."item_ingredients" to "authenticated";

grant trigger on table "staging"."item_ingredients" to "authenticated";

grant truncate on table "staging"."item_ingredients" to "authenticated";

grant update on table "staging"."item_ingredients" to "authenticated";

grant delete on table "staging"."item_ingredients" to "service_role";

grant insert on table "staging"."item_ingredients" to "service_role";

grant references on table "staging"."item_ingredients" to "service_role";

grant select on table "staging"."item_ingredients" to "service_role";

grant trigger on table "staging"."item_ingredients" to "service_role";

grant truncate on table "staging"."item_ingredients" to "service_role";

grant update on table "staging"."item_ingredients" to "service_role";

grant delete on table "staging"."item_modifications" to "anon";

grant insert on table "staging"."item_modifications" to "anon";

grant references on table "staging"."item_modifications" to "anon";

grant select on table "staging"."item_modifications" to "anon";

grant trigger on table "staging"."item_modifications" to "anon";

grant truncate on table "staging"."item_modifications" to "anon";

grant update on table "staging"."item_modifications" to "anon";

grant delete on table "staging"."item_modifications" to "authenticated";

grant insert on table "staging"."item_modifications" to "authenticated";

grant references on table "staging"."item_modifications" to "authenticated";

grant select on table "staging"."item_modifications" to "authenticated";

grant trigger on table "staging"."item_modifications" to "authenticated";

grant truncate on table "staging"."item_modifications" to "authenticated";

grant update on table "staging"."item_modifications" to "authenticated";

grant delete on table "staging"."item_modifications" to "service_role";

grant insert on table "staging"."item_modifications" to "service_role";

grant references on table "staging"."item_modifications" to "service_role";

grant select on table "staging"."item_modifications" to "service_role";

grant trigger on table "staging"."item_modifications" to "service_role";

grant truncate on table "staging"."item_modifications" to "service_role";

grant update on table "staging"."item_modifications" to "service_role";

grant delete on table "staging"."item_statuses" to "anon";

grant insert on table "staging"."item_statuses" to "anon";

grant references on table "staging"."item_statuses" to "anon";

grant select on table "staging"."item_statuses" to "anon";

grant trigger on table "staging"."item_statuses" to "anon";

grant truncate on table "staging"."item_statuses" to "anon";

grant update on table "staging"."item_statuses" to "anon";

grant delete on table "staging"."item_statuses" to "authenticated";

grant insert on table "staging"."item_statuses" to "authenticated";

grant references on table "staging"."item_statuses" to "authenticated";

grant select on table "staging"."item_statuses" to "authenticated";

grant trigger on table "staging"."item_statuses" to "authenticated";

grant truncate on table "staging"."item_statuses" to "authenticated";

grant update on table "staging"."item_statuses" to "authenticated";

grant delete on table "staging"."item_statuses" to "service_role";

grant insert on table "staging"."item_statuses" to "service_role";

grant references on table "staging"."item_statuses" to "service_role";

grant select on table "staging"."item_statuses" to "service_role";

grant trigger on table "staging"."item_statuses" to "service_role";

grant truncate on table "staging"."item_statuses" to "service_role";

grant update on table "staging"."item_statuses" to "service_role";

grant delete on table "staging"."items" to "anon";

grant insert on table "staging"."items" to "anon";

grant references on table "staging"."items" to "anon";

grant select on table "staging"."items" to "anon";

grant trigger on table "staging"."items" to "anon";

grant truncate on table "staging"."items" to "anon";

grant update on table "staging"."items" to "anon";

grant delete on table "staging"."items" to "authenticated";

grant insert on table "staging"."items" to "authenticated";

grant references on table "staging"."items" to "authenticated";

grant select on table "staging"."items" to "authenticated";

grant trigger on table "staging"."items" to "authenticated";

grant truncate on table "staging"."items" to "authenticated";

grant update on table "staging"."items" to "authenticated";

grant delete on table "staging"."items" to "service_role";

grant insert on table "staging"."items" to "service_role";

grant references on table "staging"."items" to "service_role";

grant select on table "staging"."items" to "service_role";

grant trigger on table "staging"."items" to "service_role";

grant truncate on table "staging"."items" to "service_role";

grant update on table "staging"."items" to "service_role";

grant delete on table "staging"."locations" to "anon";

grant insert on table "staging"."locations" to "anon";

grant references on table "staging"."locations" to "anon";

grant select on table "staging"."locations" to "anon";

grant trigger on table "staging"."locations" to "anon";

grant truncate on table "staging"."locations" to "anon";

grant update on table "staging"."locations" to "anon";

grant delete on table "staging"."locations" to "authenticated";

grant insert on table "staging"."locations" to "authenticated";

grant references on table "staging"."locations" to "authenticated";

grant select on table "staging"."locations" to "authenticated";

grant trigger on table "staging"."locations" to "authenticated";

grant truncate on table "staging"."locations" to "authenticated";

grant update on table "staging"."locations" to "authenticated";

grant delete on table "staging"."locations" to "service_role";

grant insert on table "staging"."locations" to "service_role";

grant references on table "staging"."locations" to "service_role";

grant select on table "staging"."locations" to "service_role";

grant trigger on table "staging"."locations" to "service_role";

grant truncate on table "staging"."locations" to "service_role";

grant update on table "staging"."locations" to "service_role";

grant delete on table "staging"."modifications" to "anon";

grant insert on table "staging"."modifications" to "anon";

grant references on table "staging"."modifications" to "anon";

grant select on table "staging"."modifications" to "anon";

grant trigger on table "staging"."modifications" to "anon";

grant truncate on table "staging"."modifications" to "anon";

grant update on table "staging"."modifications" to "anon";

grant delete on table "staging"."modifications" to "authenticated";

grant insert on table "staging"."modifications" to "authenticated";

grant references on table "staging"."modifications" to "authenticated";

grant select on table "staging"."modifications" to "authenticated";

grant trigger on table "staging"."modifications" to "authenticated";

grant truncate on table "staging"."modifications" to "authenticated";

grant update on table "staging"."modifications" to "authenticated";

grant delete on table "staging"."modifications" to "service_role";

grant insert on table "staging"."modifications" to "service_role";

grant references on table "staging"."modifications" to "service_role";

grant select on table "staging"."modifications" to "service_role";

grant trigger on table "staging"."modifications" to "service_role";

grant truncate on table "staging"."modifications" to "service_role";

grant update on table "staging"."modifications" to "service_role";

grant delete on table "staging"."order_statuses" to "anon";

grant insert on table "staging"."order_statuses" to "anon";

grant references on table "staging"."order_statuses" to "anon";

grant select on table "staging"."order_statuses" to "anon";

grant trigger on table "staging"."order_statuses" to "anon";

grant truncate on table "staging"."order_statuses" to "anon";

grant update on table "staging"."order_statuses" to "anon";

grant delete on table "staging"."order_statuses" to "authenticated";

grant insert on table "staging"."order_statuses" to "authenticated";

grant references on table "staging"."order_statuses" to "authenticated";

grant select on table "staging"."order_statuses" to "authenticated";

grant trigger on table "staging"."order_statuses" to "authenticated";

grant truncate on table "staging"."order_statuses" to "authenticated";

grant update on table "staging"."order_statuses" to "authenticated";

grant delete on table "staging"."order_statuses" to "service_role";

grant insert on table "staging"."order_statuses" to "service_role";

grant references on table "staging"."order_statuses" to "service_role";

grant select on table "staging"."order_statuses" to "service_role";

grant trigger on table "staging"."order_statuses" to "service_role";

grant truncate on table "staging"."order_statuses" to "service_role";

grant update on table "staging"."order_statuses" to "service_role";

grant delete on table "staging"."order_types" to "anon";

grant insert on table "staging"."order_types" to "anon";

grant references on table "staging"."order_types" to "anon";

grant select on table "staging"."order_types" to "anon";

grant trigger on table "staging"."order_types" to "anon";

grant truncate on table "staging"."order_types" to "anon";

grant update on table "staging"."order_types" to "anon";

grant delete on table "staging"."order_types" to "authenticated";

grant insert on table "staging"."order_types" to "authenticated";

grant references on table "staging"."order_types" to "authenticated";

grant select on table "staging"."order_types" to "authenticated";

grant trigger on table "staging"."order_types" to "authenticated";

grant truncate on table "staging"."order_types" to "authenticated";

grant update on table "staging"."order_types" to "authenticated";

grant delete on table "staging"."order_types" to "service_role";

grant insert on table "staging"."order_types" to "service_role";

grant references on table "staging"."order_types" to "service_role";

grant select on table "staging"."order_types" to "service_role";

grant trigger on table "staging"."order_types" to "service_role";

grant truncate on table "staging"."order_types" to "service_role";

grant update on table "staging"."order_types" to "service_role";

grant delete on table "staging"."receipt_templates" to "anon";

grant insert on table "staging"."receipt_templates" to "anon";

grant references on table "staging"."receipt_templates" to "anon";

grant select on table "staging"."receipt_templates" to "anon";

grant trigger on table "staging"."receipt_templates" to "anon";

grant truncate on table "staging"."receipt_templates" to "anon";

grant update on table "staging"."receipt_templates" to "anon";

grant delete on table "staging"."receipt_templates" to "authenticated";

grant insert on table "staging"."receipt_templates" to "authenticated";

grant references on table "staging"."receipt_templates" to "authenticated";

grant select on table "staging"."receipt_templates" to "authenticated";

grant trigger on table "staging"."receipt_templates" to "authenticated";

grant truncate on table "staging"."receipt_templates" to "authenticated";

grant update on table "staging"."receipt_templates" to "authenticated";

grant delete on table "staging"."receipt_templates" to "service_role";

grant insert on table "staging"."receipt_templates" to "service_role";

grant references on table "staging"."receipt_templates" to "service_role";

grant select on table "staging"."receipt_templates" to "service_role";

grant trigger on table "staging"."receipt_templates" to "service_role";

grant truncate on table "staging"."receipt_templates" to "service_role";

grant update on table "staging"."receipt_templates" to "service_role";

create policy "select item category for auth users"
on "staging"."categories"
as permissive
for select
to authenticated
using (true);


create policy "allow select category mods on auth"
on "staging"."category_modifications"
as permissive
for select
to authenticated
using (true);


create policy "allow select for franchise on auth"
on "staging"."franchises"
as permissive
for select
to authenticated
using (true);


create policy "select ingredients for auth users"
on "staging"."ingredients"
as permissive
for select
to authenticated
using (true);


create policy "select item ingredients for auth users"
on "staging"."item_ingredients"
as permissive
for select
to authenticated
using (true);


create policy "select item status for auth users"
on "staging"."item_statuses"
as permissive
for select
to authenticated
using (true);


create policy "select menu items for auth users"
on "staging"."items"
as permissive
for select
to authenticated
using (true);


create policy "Enable read access for all users"
on "staging"."locations"
as permissive
for select
to public
using (true);


create policy "select mods for auth users"
on "staging"."modifications"
as permissive
for select
to authenticated
using (true);


create policy "select order status for auth users"
on "staging"."order_statuses"
as permissive
for select
to authenticated
using (true);



