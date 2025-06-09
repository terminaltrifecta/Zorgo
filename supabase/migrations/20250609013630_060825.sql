drop policy "Public categories" on "public"."category";

drop policy "Enable read access for all users" on "public"."customers";

drop policy "Enable delete for authenticated users only" on "public"."items";

drop policy "Enable insert for authenticated users only" on "public"."items";

drop policy "Makes menu publically readable" on "public"."items";

drop policy "Enable insert for authenticated users only" on "public"."locations";

drop policy "Makes locations public" on "public"."locations";

drop policy "Enable delete for authenticated users only" on "public"."modifications";

drop policy "Enable insert for authenticated users only" on "public"."modifications";

drop policy "publically visible" on "public"."modifications";

drop policy "Enable select for modified items based on location user" on "public"."modified_ordered_items";

drop policy "Enable ordered_items access based on location user_id" on "public"."ordered_items";

drop policy "ALLOW PEOPLE TO UPDATE THE FUCKING ORDER STATUS I HATE RLS" on "public"."orders";

drop policy "Enable orders access based on location user_id" on "public"."orders";

drop policy "Makes promotions public" on "public"."promotions";

revoke delete on table "public"."category" from "anon";

revoke insert on table "public"."category" from "anon";

revoke references on table "public"."category" from "anon";

revoke select on table "public"."category" from "anon";

revoke trigger on table "public"."category" from "anon";

revoke truncate on table "public"."category" from "anon";

revoke update on table "public"."category" from "anon";

revoke delete on table "public"."category" from "authenticated";

revoke insert on table "public"."category" from "authenticated";

revoke references on table "public"."category" from "authenticated";

revoke select on table "public"."category" from "authenticated";

revoke trigger on table "public"."category" from "authenticated";

revoke truncate on table "public"."category" from "authenticated";

revoke update on table "public"."category" from "authenticated";

revoke delete on table "public"."category" from "service_role";

revoke insert on table "public"."category" from "service_role";

revoke references on table "public"."category" from "service_role";

revoke select on table "public"."category" from "service_role";

revoke trigger on table "public"."category" from "service_role";

revoke truncate on table "public"."category" from "service_role";

revoke update on table "public"."category" from "service_role";

revoke delete on table "public"."customers" from "anon";

revoke insert on table "public"."customers" from "anon";

revoke references on table "public"."customers" from "anon";

revoke select on table "public"."customers" from "anon";

revoke trigger on table "public"."customers" from "anon";

revoke truncate on table "public"."customers" from "anon";

revoke update on table "public"."customers" from "anon";

revoke delete on table "public"."customers" from "authenticated";

revoke insert on table "public"."customers" from "authenticated";

revoke references on table "public"."customers" from "authenticated";

revoke select on table "public"."customers" from "authenticated";

revoke trigger on table "public"."customers" from "authenticated";

revoke truncate on table "public"."customers" from "authenticated";

revoke update on table "public"."customers" from "authenticated";

revoke delete on table "public"."customers" from "service_role";

revoke insert on table "public"."customers" from "service_role";

revoke references on table "public"."customers" from "service_role";

revoke select on table "public"."customers" from "service_role";

revoke trigger on table "public"."customers" from "service_role";

revoke truncate on table "public"."customers" from "service_role";

revoke update on table "public"."customers" from "service_role";

revoke delete on table "public"."franchise" from "anon";

revoke insert on table "public"."franchise" from "anon";

revoke references on table "public"."franchise" from "anon";

revoke select on table "public"."franchise" from "anon";

revoke trigger on table "public"."franchise" from "anon";

revoke truncate on table "public"."franchise" from "anon";

revoke update on table "public"."franchise" from "anon";

revoke delete on table "public"."franchise" from "authenticated";

revoke insert on table "public"."franchise" from "authenticated";

revoke references on table "public"."franchise" from "authenticated";

revoke select on table "public"."franchise" from "authenticated";

revoke trigger on table "public"."franchise" from "authenticated";

revoke truncate on table "public"."franchise" from "authenticated";

revoke update on table "public"."franchise" from "authenticated";

revoke delete on table "public"."franchise" from "service_role";

revoke insert on table "public"."franchise" from "service_role";

revoke references on table "public"."franchise" from "service_role";

revoke select on table "public"."franchise" from "service_role";

revoke trigger on table "public"."franchise" from "service_role";

revoke truncate on table "public"."franchise" from "service_role";

revoke update on table "public"."franchise" from "service_role";

revoke delete on table "public"."items" from "anon";

revoke insert on table "public"."items" from "anon";

revoke references on table "public"."items" from "anon";

revoke select on table "public"."items" from "anon";

revoke trigger on table "public"."items" from "anon";

revoke truncate on table "public"."items" from "anon";

revoke update on table "public"."items" from "anon";

revoke delete on table "public"."items" from "authenticated";

revoke insert on table "public"."items" from "authenticated";

revoke references on table "public"."items" from "authenticated";

revoke select on table "public"."items" from "authenticated";

revoke trigger on table "public"."items" from "authenticated";

revoke truncate on table "public"."items" from "authenticated";

revoke update on table "public"."items" from "authenticated";

revoke delete on table "public"."items" from "service_role";

revoke insert on table "public"."items" from "service_role";

revoke references on table "public"."items" from "service_role";

revoke select on table "public"."items" from "service_role";

revoke trigger on table "public"."items" from "service_role";

revoke truncate on table "public"."items" from "service_role";

revoke update on table "public"."items" from "service_role";

revoke delete on table "public"."locations" from "anon";

revoke insert on table "public"."locations" from "anon";

revoke references on table "public"."locations" from "anon";

revoke select on table "public"."locations" from "anon";

revoke trigger on table "public"."locations" from "anon";

revoke truncate on table "public"."locations" from "anon";

revoke update on table "public"."locations" from "anon";

revoke delete on table "public"."locations" from "authenticated";

revoke insert on table "public"."locations" from "authenticated";

revoke references on table "public"."locations" from "authenticated";

revoke select on table "public"."locations" from "authenticated";

revoke trigger on table "public"."locations" from "authenticated";

revoke truncate on table "public"."locations" from "authenticated";

revoke update on table "public"."locations" from "authenticated";

revoke delete on table "public"."locations" from "service_role";

revoke insert on table "public"."locations" from "service_role";

revoke references on table "public"."locations" from "service_role";

revoke select on table "public"."locations" from "service_role";

revoke trigger on table "public"."locations" from "service_role";

revoke truncate on table "public"."locations" from "service_role";

revoke update on table "public"."locations" from "service_role";

revoke delete on table "public"."modifications" from "anon";

revoke insert on table "public"."modifications" from "anon";

revoke references on table "public"."modifications" from "anon";

revoke select on table "public"."modifications" from "anon";

revoke trigger on table "public"."modifications" from "anon";

revoke truncate on table "public"."modifications" from "anon";

revoke update on table "public"."modifications" from "anon";

revoke delete on table "public"."modifications" from "authenticated";

revoke insert on table "public"."modifications" from "authenticated";

revoke references on table "public"."modifications" from "authenticated";

revoke select on table "public"."modifications" from "authenticated";

revoke trigger on table "public"."modifications" from "authenticated";

revoke truncate on table "public"."modifications" from "authenticated";

revoke update on table "public"."modifications" from "authenticated";

revoke delete on table "public"."modifications" from "service_role";

revoke insert on table "public"."modifications" from "service_role";

revoke references on table "public"."modifications" from "service_role";

revoke select on table "public"."modifications" from "service_role";

revoke trigger on table "public"."modifications" from "service_role";

revoke truncate on table "public"."modifications" from "service_role";

revoke update on table "public"."modifications" from "service_role";

revoke delete on table "public"."modified_ordered_items" from "anon";

revoke insert on table "public"."modified_ordered_items" from "anon";

revoke references on table "public"."modified_ordered_items" from "anon";

revoke select on table "public"."modified_ordered_items" from "anon";

revoke trigger on table "public"."modified_ordered_items" from "anon";

revoke truncate on table "public"."modified_ordered_items" from "anon";

revoke update on table "public"."modified_ordered_items" from "anon";

revoke delete on table "public"."modified_ordered_items" from "authenticated";

revoke insert on table "public"."modified_ordered_items" from "authenticated";

revoke references on table "public"."modified_ordered_items" from "authenticated";

revoke select on table "public"."modified_ordered_items" from "authenticated";

revoke trigger on table "public"."modified_ordered_items" from "authenticated";

revoke truncate on table "public"."modified_ordered_items" from "authenticated";

revoke update on table "public"."modified_ordered_items" from "authenticated";

revoke delete on table "public"."modified_ordered_items" from "service_role";

revoke insert on table "public"."modified_ordered_items" from "service_role";

revoke references on table "public"."modified_ordered_items" from "service_role";

revoke select on table "public"."modified_ordered_items" from "service_role";

revoke trigger on table "public"."modified_ordered_items" from "service_role";

revoke truncate on table "public"."modified_ordered_items" from "service_role";

revoke update on table "public"."modified_ordered_items" from "service_role";

revoke delete on table "public"."promotion_types" from "anon";

revoke insert on table "public"."promotion_types" from "anon";

revoke references on table "public"."promotion_types" from "anon";

revoke select on table "public"."promotion_types" from "anon";

revoke trigger on table "public"."promotion_types" from "anon";

revoke truncate on table "public"."promotion_types" from "anon";

revoke update on table "public"."promotion_types" from "anon";

revoke delete on table "public"."promotion_types" from "authenticated";

revoke insert on table "public"."promotion_types" from "authenticated";

revoke references on table "public"."promotion_types" from "authenticated";

revoke select on table "public"."promotion_types" from "authenticated";

revoke trigger on table "public"."promotion_types" from "authenticated";

revoke truncate on table "public"."promotion_types" from "authenticated";

revoke update on table "public"."promotion_types" from "authenticated";

revoke delete on table "public"."promotion_types" from "service_role";

revoke insert on table "public"."promotion_types" from "service_role";

revoke references on table "public"."promotion_types" from "service_role";

revoke select on table "public"."promotion_types" from "service_role";

revoke trigger on table "public"."promotion_types" from "service_role";

revoke truncate on table "public"."promotion_types" from "service_role";

revoke update on table "public"."promotion_types" from "service_role";

revoke delete on table "public"."promotions" from "anon";

revoke insert on table "public"."promotions" from "anon";

revoke references on table "public"."promotions" from "anon";

revoke select on table "public"."promotions" from "anon";

revoke trigger on table "public"."promotions" from "anon";

revoke truncate on table "public"."promotions" from "anon";

revoke update on table "public"."promotions" from "anon";

revoke delete on table "public"."promotions" from "authenticated";

revoke insert on table "public"."promotions" from "authenticated";

revoke references on table "public"."promotions" from "authenticated";

revoke select on table "public"."promotions" from "authenticated";

revoke trigger on table "public"."promotions" from "authenticated";

revoke truncate on table "public"."promotions" from "authenticated";

revoke update on table "public"."promotions" from "authenticated";

revoke delete on table "public"."promotions" from "service_role";

revoke insert on table "public"."promotions" from "service_role";

revoke references on table "public"."promotions" from "service_role";

revoke select on table "public"."promotions" from "service_role";

revoke trigger on table "public"."promotions" from "service_role";

revoke truncate on table "public"."promotions" from "service_role";

revoke update on table "public"."promotions" from "service_role";

revoke delete on table "public"."realtime_metrics" from "anon";

revoke insert on table "public"."realtime_metrics" from "anon";

revoke references on table "public"."realtime_metrics" from "anon";

revoke select on table "public"."realtime_metrics" from "anon";

revoke trigger on table "public"."realtime_metrics" from "anon";

revoke truncate on table "public"."realtime_metrics" from "anon";

revoke update on table "public"."realtime_metrics" from "anon";

revoke delete on table "public"."realtime_metrics" from "authenticated";

revoke insert on table "public"."realtime_metrics" from "authenticated";

revoke references on table "public"."realtime_metrics" from "authenticated";

revoke select on table "public"."realtime_metrics" from "authenticated";

revoke trigger on table "public"."realtime_metrics" from "authenticated";

revoke truncate on table "public"."realtime_metrics" from "authenticated";

revoke update on table "public"."realtime_metrics" from "authenticated";

revoke delete on table "public"."realtime_metrics" from "service_role";

revoke insert on table "public"."realtime_metrics" from "service_role";

revoke references on table "public"."realtime_metrics" from "service_role";

revoke select on table "public"."realtime_metrics" from "service_role";

revoke trigger on table "public"."realtime_metrics" from "service_role";

revoke truncate on table "public"."realtime_metrics" from "service_role";

revoke update on table "public"."realtime_metrics" from "service_role";

revoke delete on table "public"."status" from "anon";

revoke insert on table "public"."status" from "anon";

revoke references on table "public"."status" from "anon";

revoke select on table "public"."status" from "anon";

revoke trigger on table "public"."status" from "anon";

revoke truncate on table "public"."status" from "anon";

revoke update on table "public"."status" from "anon";

revoke delete on table "public"."status" from "authenticated";

revoke insert on table "public"."status" from "authenticated";

revoke references on table "public"."status" from "authenticated";

revoke select on table "public"."status" from "authenticated";

revoke trigger on table "public"."status" from "authenticated";

revoke truncate on table "public"."status" from "authenticated";

revoke update on table "public"."status" from "authenticated";

revoke delete on table "public"."status" from "service_role";

revoke insert on table "public"."status" from "service_role";

revoke references on table "public"."status" from "service_role";

revoke select on table "public"."status" from "service_role";

revoke trigger on table "public"."status" from "service_role";

revoke truncate on table "public"."status" from "service_role";

revoke update on table "public"."status" from "service_role";

revoke delete on table "public"."temporary_orders" from "anon";

revoke insert on table "public"."temporary_orders" from "anon";

revoke references on table "public"."temporary_orders" from "anon";

revoke select on table "public"."temporary_orders" from "anon";

revoke trigger on table "public"."temporary_orders" from "anon";

revoke truncate on table "public"."temporary_orders" from "anon";

revoke update on table "public"."temporary_orders" from "anon";

revoke delete on table "public"."temporary_orders" from "authenticated";

revoke insert on table "public"."temporary_orders" from "authenticated";

revoke references on table "public"."temporary_orders" from "authenticated";

revoke select on table "public"."temporary_orders" from "authenticated";

revoke trigger on table "public"."temporary_orders" from "authenticated";

revoke truncate on table "public"."temporary_orders" from "authenticated";

revoke update on table "public"."temporary_orders" from "authenticated";

revoke delete on table "public"."temporary_orders" from "service_role";

revoke insert on table "public"."temporary_orders" from "service_role";

revoke references on table "public"."temporary_orders" from "service_role";

revoke select on table "public"."temporary_orders" from "service_role";

revoke trigger on table "public"."temporary_orders" from "service_role";

revoke truncate on table "public"."temporary_orders" from "service_role";

revoke update on table "public"."temporary_orders" from "service_role";

alter table "public"."items" drop constraint "items_category_id_fkey";

alter table "public"."items" drop constraint "items_franchise_id_foreign";

alter table "public"."items" drop constraint "items_status_id_fkey";

alter table "public"."locations" drop constraint "locations_franchise_id_foreign";

alter table "public"."modifications" drop constraint "modifications_category_id_fkey";

alter table "public"."modifications" drop constraint "modifications_item_id_fkey";

alter table "public"."modifications" drop constraint "modifications_location_id_foreign";

alter table "public"."modified_ordered_items" drop constraint "modifications";

alter table "public"."modified_ordered_items" drop constraint "ordered_items";

alter table "public"."ordered_items" drop constraint "ordered_items_item_id_foreign";

alter table "public"."ordered_items" drop constraint "ordered_items_order_id_foreign";

alter table "public"."ordered_items" drop constraint "ordered_items_ordered_item_id_key";

alter table "public"."orders" drop constraint "orders_customer_id_foreign";

alter table "public"."orders" drop constraint "orders_location_id_foreign";

alter table "public"."orders" drop constraint "orders_order_id_key";

alter table "public"."orders" drop constraint "orders_promo_code_fkey";

alter table "public"."orders" drop constraint "orders_promotion_id_fkey";

alter table "public"."orders" drop constraint "orders_status_id_foreign";

alter table "public"."promotions" drop constraint "check_franchise_or_location";

alter table "public"."promotions" drop constraint "fk_customer";

alter table "public"."promotions" drop constraint "fk_franchise";

alter table "public"."promotions" drop constraint "fk_item";

alter table "public"."promotions" drop constraint "fk_location";

alter table "public"."promotions" drop constraint "promotions_promotion_type_id_fkey";

alter table "public"."temporary_orders" drop constraint "temporary_orders_location_id_fkey";

alter table "public"."temporary_orders" drop constraint "temporary_orders_promotion_id_fkey";

alter table "public"."popularity" drop constraint "fk_item_id";

alter table "public"."category" drop constraint "category_pkey";

alter table "public"."customers" drop constraint "customers_pkey";

alter table "public"."franchise" drop constraint "franchise_pkey";

alter table "public"."items" drop constraint "items_pkey";

alter table "public"."locations" drop constraint "locations_pkey";

alter table "public"."modifications" drop constraint "modifications_pkey";

alter table "public"."modified_ordered_items" drop constraint "modified_ordered_items_pkey";

alter table "public"."orders" drop constraint "orders_pkey";

alter table "public"."promotion_types" drop constraint "promotion_types_pkey";

alter table "public"."promotions" drop constraint "promotions_pkey";

alter table "public"."realtime_metrics" drop constraint "realtime_metrics_pkey";

alter table "public"."status" drop constraint "status_pkey";

alter table "public"."temporary_orders" drop constraint "temporary_orders_pkey";

drop index if exists "public"."category_pkey";

drop index if exists "public"."customers_pkey";

drop index if exists "public"."franchise_pkey";

drop index if exists "public"."items_franchise_id_index";

drop index if exists "public"."items_pkey";

drop index if exists "public"."locations_franchise_id_index";

drop index if exists "public"."locations_pkey";

drop index if exists "public"."modified_ordered_items_pkey";

drop index if exists "public"."ordered_items_order_id_index";

drop index if exists "public"."ordered_items_ordered_item_id_key";

drop index if exists "public"."orders_customer_id_index";

drop index if exists "public"."orders_location_id_index";

drop index if exists "public"."orders_order_id_key";

drop index if exists "public"."orders_pkey";

drop index if exists "public"."promotion_types_pkey";

drop index if exists "public"."promotions_pkey";

drop index if exists "public"."realtime_metrics_pkey";

drop index if exists "public"."status_pkey";

drop index if exists "public"."temporary_orders_pkey";

drop index if exists "public"."modifications_pkey";

drop table "public"."category";

drop table "public"."customers";

drop table "public"."franchise";

drop table "public"."items";

drop table "public"."locations";

drop table "public"."modifications";

drop table "public"."modified_ordered_items";

drop table "public"."promotion_types";

drop table "public"."promotions";

drop table "public"."realtime_metrics";

drop table "public"."status";

drop table "public"."temporary_orders";

create table "public"."_item_category" (
    "category_id" bigint generated by default as identity not null,
    "name" text not null,
    "franchise_id" bigint
);


alter table "public"."_item_category" enable row level security;

create table "public"."_promotions" (
    "id" bigint generated by default as identity not null,
    "name" text
);


alter table "public"."_promotions" enable row level security;

create table "public"."_status_item" (
    "status_id" bigint generated by default as identity not null,
    "status" text not null
);


alter table "public"."_status_item" enable row level security;

create table "public"."_status_order" (
    "status_id" smallint generated by default as identity not null,
    "status" text not null
);


alter table "public"."_status_order" enable row level security;

create table "public"."ingredients_per_item" (
    "item_id" bigint not null,
    "ingredient_id" bigint not null,
    "grams_ingredient_used" double precision
);


alter table "public"."ingredients_per_item" enable row level security;

create table "public"."menu_ingredients" (
    "ingredient_id" bigint generated by default as identity not null,
    "name" text not null,
    "supplier_id" bigint,
    "cost_per_kg" bigint
);


alter table "public"."menu_ingredients" enable row level security;

create table "public"."menu_items" (
    "item_id" bigint generated by default as identity not null,
    "franchise_id" bigint not null,
    "location_id" bigint,
    "name" text,
    "price" numeric,
    "status_id" bigint,
    "category_id" bigint,
    "ingredients" json
);


alter table "public"."menu_items" enable row level security;

create table "public"."menu_modifications" (
    "modification_id" bigint generated by default as identity not null,
    "modification" text not null,
    "franchise_id" bigint,
    "location_id" bigint,
    "price" bigint
);


alter table "public"."menu_modifications" enable row level security;

create table "public"."metrics_popularity" (
    "item_id" integer not null,
    "total_quantity" integer not null
);


create table "public"."modifications_per_category" (
    "category_id" bigint not null,
    "modification_id" bigint not null
);


alter table "public"."modifications_per_category" enable row level security;

create table "public"."modifications_per_item" (
    "item_id" bigint not null,
    "modification_id" bigint not null
);


alter table "public"."modifications_per_item" enable row level security;

create table "public"."ordered_modifications" (
    "modification_id" bigint not null,
    "ordered_item_id" bigint not null
);


alter table "public"."ordered_modifications" enable row level security;

create table "public"."receipts" (
    "receipt_id" bigint generated by default as identity not null
);


alter table "public"."receipts" enable row level security;

create table "public"."store_franchise" (
    "franchise_id" bigint not null,
    "name" text not null
);


alter table "public"."store_franchise" enable row level security;

create table "public"."store_inventory" (
    "franchise_id" bigint generated by default as identity not null,
    "location_id" bigint not null,
    "ingredient_id" bigint not null,
    "quantity" bigint
);


alter table "public"."store_inventory" enable row level security;

create table "public"."store_locations" (
    "location_id" bigint generated by default as identity not null,
    "location" geography,
    "franchise_id" bigint not null,
    "location_name" text,
    "user_id" uuid,
    "monday_open" time without time zone,
    "monday_close" time without time zone,
    "tuesday_open" time without time zone,
    "tuesday_close" time without time zone,
    "wednesday_open" time without time zone,
    "wednesday_close" time without time zone,
    "thursday_open" time without time zone,
    "thursday_close" time without time zone,
    "friday_open" time without time zone,
    "friday_close" time without time zone,
    "saturday_open" time without time zone,
    "saturday_close" time without time zone,
    "sunday_open" time without time zone,
    "sunday_close" time without time zone,
    "force_close" boolean not null default false
);


alter table "public"."store_locations" enable row level security;

create table "public"."suppliers" (
    "supplier_id" bigint generated by default as identity not null,
    "supplier" text not null
);


alter table "public"."suppliers" enable row level security;

alter table "public"."ordered_items" alter column "item_id" drop not null;

alter table "public"."ordered_items" alter column "quantity" drop not null;

alter table "public"."orders" drop column "is_pickup";

alter table "public"."orders" drop column "promo_code";

alter table "public"."orders" add column "stripe_charge_id" text;

alter table "public"."orders" add column "stripe_refund_id" text;

alter table "public"."orders" alter column "order_id" drop identity;

CREATE UNIQUE INDEX _item_category_category_id_key ON public._item_category USING btree (category_id);

CREATE UNIQUE INDEX _item_category_pkey ON public._item_category USING btree (category_id);

CREATE UNIQUE INDEX _promotions_id_key ON public._promotions USING btree (id);

CREATE UNIQUE INDEX _promotions_pkey ON public._promotions USING btree (id);

CREATE UNIQUE INDEX _status_item_pkey ON public._status_item USING btree (status_id);

CREATE UNIQUE INDEX _status_item_status_id_key ON public._status_item USING btree (status_id);

CREATE UNIQUE INDEX _status_order_pkey ON public._status_order USING btree (status_id);

CREATE UNIQUE INDEX _status_order_status_id_key ON public._status_order USING btree (status_id);

CREATE UNIQUE INDEX ingredients_ingredient_id_key ON public.menu_ingredients USING btree (ingredient_id);

CREATE UNIQUE INDEX ingredients_per_item_pkey ON public.ingredients_per_item USING btree (item_id, ingredient_id);

CREATE UNIQUE INDEX ingredients_pkey ON public.menu_ingredients USING btree (ingredient_id);

CREATE UNIQUE INDEX modifications_modification_id_key ON public.menu_modifications USING btree (modification_id);

CREATE UNIQUE INDEX modifications_per_category_pkey ON public.modifications_per_category USING btree (category_id, modification_id);

CREATE UNIQUE INDEX modifications_per_item_pkey ON public.modifications_per_item USING btree (item_id, modification_id);

CREATE UNIQUE INDEX ordered_carts_pkey ON public.orders USING btree (order_id);

CREATE UNIQUE INDEX ordered_modifications_pkey ON public.ordered_modifications USING btree (modification_id, ordered_item_id);

CREATE UNIQUE INDEX receipts_pkey ON public.receipts USING btree (receipt_id);

CREATE UNIQUE INDEX store_franchise_pkey ON public.store_franchise USING btree (franchise_id);

CREATE UNIQUE INDEX store_inventory_pkey ON public.store_inventory USING btree (location_id, ingredient_id);

CREATE UNIQUE INDEX store_items_pkey ON public.menu_items USING btree (item_id);

CREATE UNIQUE INDEX store_locations_location_id_key ON public.store_locations USING btree (location_id);

CREATE UNIQUE INDEX store_locations_pkey ON public.store_locations USING btree (location_id);

CREATE UNIQUE INDEX suppliers_pkey ON public.suppliers USING btree (supplier_id);

CREATE UNIQUE INDEX modifications_pkey ON public.menu_modifications USING btree (modification_id);

alter table "public"."_item_category" add constraint "_item_category_pkey" PRIMARY KEY using index "_item_category_pkey";

alter table "public"."_promotions" add constraint "_promotions_pkey" PRIMARY KEY using index "_promotions_pkey";

alter table "public"."_status_item" add constraint "_status_item_pkey" PRIMARY KEY using index "_status_item_pkey";

alter table "public"."_status_order" add constraint "_status_order_pkey" PRIMARY KEY using index "_status_order_pkey";

alter table "public"."ingredients_per_item" add constraint "ingredients_per_item_pkey" PRIMARY KEY using index "ingredients_per_item_pkey";

alter table "public"."menu_ingredients" add constraint "ingredients_pkey" PRIMARY KEY using index "ingredients_pkey";

alter table "public"."menu_items" add constraint "store_items_pkey" PRIMARY KEY using index "store_items_pkey";

alter table "public"."menu_modifications" add constraint "modifications_pkey" PRIMARY KEY using index "modifications_pkey";

alter table "public"."modifications_per_category" add constraint "modifications_per_category_pkey" PRIMARY KEY using index "modifications_per_category_pkey";

alter table "public"."modifications_per_item" add constraint "modifications_per_item_pkey" PRIMARY KEY using index "modifications_per_item_pkey";

alter table "public"."ordered_modifications" add constraint "ordered_modifications_pkey" PRIMARY KEY using index "ordered_modifications_pkey";

alter table "public"."orders" add constraint "ordered_carts_pkey" PRIMARY KEY using index "ordered_carts_pkey";

alter table "public"."receipts" add constraint "receipts_pkey" PRIMARY KEY using index "receipts_pkey";

alter table "public"."store_franchise" add constraint "store_franchise_pkey" PRIMARY KEY using index "store_franchise_pkey";

alter table "public"."store_inventory" add constraint "store_inventory_pkey" PRIMARY KEY using index "store_inventory_pkey";

alter table "public"."store_locations" add constraint "store_locations_pkey" PRIMARY KEY using index "store_locations_pkey";

alter table "public"."suppliers" add constraint "suppliers_pkey" PRIMARY KEY using index "suppliers_pkey";

alter table "public"."_item_category" add constraint "_item_category_category_id_key" UNIQUE using index "_item_category_category_id_key";

alter table "public"."_promotions" add constraint "_promotions_id_key" UNIQUE using index "_promotions_id_key";

alter table "public"."_status_item" add constraint "_status_item_status_id_key" UNIQUE using index "_status_item_status_id_key";

alter table "public"."_status_order" add constraint "_status_order_status_id_key" UNIQUE using index "_status_order_status_id_key";

alter table "public"."menu_ingredients" add constraint "ingredients_ingredient_id_key" UNIQUE using index "ingredients_ingredient_id_key";

alter table "public"."menu_items" add constraint "store_items_category_id_fkey" FOREIGN KEY (category_id) REFERENCES _item_category(category_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_items" validate constraint "store_items_category_id_fkey";

alter table "public"."menu_items" add constraint "store_items_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES store_franchise(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_items" validate constraint "store_items_franchise_id_fkey";

alter table "public"."menu_items" add constraint "store_items_location_id_fkey" FOREIGN KEY (location_id) REFERENCES store_locations(location_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_items" validate constraint "store_items_location_id_fkey";

alter table "public"."menu_items" add constraint "store_items_status_id_fkey" FOREIGN KEY (status_id) REFERENCES _status_item(status_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_items" validate constraint "store_items_status_id_fkey";

alter table "public"."menu_modifications" add constraint "modifications_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES store_franchise(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_modifications" validate constraint "modifications_franchise_id_fkey";

alter table "public"."menu_modifications" add constraint "modifications_location_id_fkey" FOREIGN KEY (location_id) REFERENCES store_locations(location_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_modifications" validate constraint "modifications_location_id_fkey";

alter table "public"."menu_modifications" add constraint "modifications_modification_id_key" UNIQUE using index "modifications_modification_id_key";

alter table "public"."ordered_items" add constraint "ordered_items_order_id_fkey" FOREIGN KEY (order_id) REFERENCES orders(order_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."ordered_items" validate constraint "ordered_items_order_id_fkey";

alter table "public"."store_inventory" add constraint "store_inventory_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES store_franchise(franchise_id) not valid;

alter table "public"."store_inventory" validate constraint "store_inventory_franchise_id_fkey";

alter table "public"."store_locations" add constraint "store_locations_location_id_key" UNIQUE using index "store_locations_location_id_key";

alter table "public"."popularity" add constraint "fk_item_id" FOREIGN KEY (item_id) REFERENCES menu_items(item_id) not valid;

alter table "public"."popularity" validate constraint "fk_item_id";

grant delete on table "public"."_item_category" to "anon";

grant insert on table "public"."_item_category" to "anon";

grant references on table "public"."_item_category" to "anon";

grant select on table "public"."_item_category" to "anon";

grant trigger on table "public"."_item_category" to "anon";

grant truncate on table "public"."_item_category" to "anon";

grant update on table "public"."_item_category" to "anon";

grant delete on table "public"."_item_category" to "authenticated";

grant insert on table "public"."_item_category" to "authenticated";

grant references on table "public"."_item_category" to "authenticated";

grant select on table "public"."_item_category" to "authenticated";

grant trigger on table "public"."_item_category" to "authenticated";

grant truncate on table "public"."_item_category" to "authenticated";

grant update on table "public"."_item_category" to "authenticated";

grant delete on table "public"."_item_category" to "service_role";

grant insert on table "public"."_item_category" to "service_role";

grant references on table "public"."_item_category" to "service_role";

grant select on table "public"."_item_category" to "service_role";

grant trigger on table "public"."_item_category" to "service_role";

grant truncate on table "public"."_item_category" to "service_role";

grant update on table "public"."_item_category" to "service_role";

grant delete on table "public"."_promotions" to "anon";

grant insert on table "public"."_promotions" to "anon";

grant references on table "public"."_promotions" to "anon";

grant select on table "public"."_promotions" to "anon";

grant trigger on table "public"."_promotions" to "anon";

grant truncate on table "public"."_promotions" to "anon";

grant update on table "public"."_promotions" to "anon";

grant delete on table "public"."_promotions" to "authenticated";

grant insert on table "public"."_promotions" to "authenticated";

grant references on table "public"."_promotions" to "authenticated";

grant select on table "public"."_promotions" to "authenticated";

grant trigger on table "public"."_promotions" to "authenticated";

grant truncate on table "public"."_promotions" to "authenticated";

grant update on table "public"."_promotions" to "authenticated";

grant delete on table "public"."_promotions" to "service_role";

grant insert on table "public"."_promotions" to "service_role";

grant references on table "public"."_promotions" to "service_role";

grant select on table "public"."_promotions" to "service_role";

grant trigger on table "public"."_promotions" to "service_role";

grant truncate on table "public"."_promotions" to "service_role";

grant update on table "public"."_promotions" to "service_role";

grant delete on table "public"."_status_item" to "anon";

grant insert on table "public"."_status_item" to "anon";

grant references on table "public"."_status_item" to "anon";

grant select on table "public"."_status_item" to "anon";

grant trigger on table "public"."_status_item" to "anon";

grant truncate on table "public"."_status_item" to "anon";

grant update on table "public"."_status_item" to "anon";

grant delete on table "public"."_status_item" to "authenticated";

grant insert on table "public"."_status_item" to "authenticated";

grant references on table "public"."_status_item" to "authenticated";

grant select on table "public"."_status_item" to "authenticated";

grant trigger on table "public"."_status_item" to "authenticated";

grant truncate on table "public"."_status_item" to "authenticated";

grant update on table "public"."_status_item" to "authenticated";

grant delete on table "public"."_status_item" to "service_role";

grant insert on table "public"."_status_item" to "service_role";

grant references on table "public"."_status_item" to "service_role";

grant select on table "public"."_status_item" to "service_role";

grant trigger on table "public"."_status_item" to "service_role";

grant truncate on table "public"."_status_item" to "service_role";

grant update on table "public"."_status_item" to "service_role";

grant delete on table "public"."_status_order" to "anon";

grant insert on table "public"."_status_order" to "anon";

grant references on table "public"."_status_order" to "anon";

grant select on table "public"."_status_order" to "anon";

grant trigger on table "public"."_status_order" to "anon";

grant truncate on table "public"."_status_order" to "anon";

grant update on table "public"."_status_order" to "anon";

grant delete on table "public"."_status_order" to "authenticated";

grant insert on table "public"."_status_order" to "authenticated";

grant references on table "public"."_status_order" to "authenticated";

grant select on table "public"."_status_order" to "authenticated";

grant trigger on table "public"."_status_order" to "authenticated";

grant truncate on table "public"."_status_order" to "authenticated";

grant update on table "public"."_status_order" to "authenticated";

grant delete on table "public"."_status_order" to "service_role";

grant insert on table "public"."_status_order" to "service_role";

grant references on table "public"."_status_order" to "service_role";

grant select on table "public"."_status_order" to "service_role";

grant trigger on table "public"."_status_order" to "service_role";

grant truncate on table "public"."_status_order" to "service_role";

grant update on table "public"."_status_order" to "service_role";

grant delete on table "public"."ingredients_per_item" to "anon";

grant insert on table "public"."ingredients_per_item" to "anon";

grant references on table "public"."ingredients_per_item" to "anon";

grant select on table "public"."ingredients_per_item" to "anon";

grant trigger on table "public"."ingredients_per_item" to "anon";

grant truncate on table "public"."ingredients_per_item" to "anon";

grant update on table "public"."ingredients_per_item" to "anon";

grant delete on table "public"."ingredients_per_item" to "authenticated";

grant insert on table "public"."ingredients_per_item" to "authenticated";

grant references on table "public"."ingredients_per_item" to "authenticated";

grant select on table "public"."ingredients_per_item" to "authenticated";

grant trigger on table "public"."ingredients_per_item" to "authenticated";

grant truncate on table "public"."ingredients_per_item" to "authenticated";

grant update on table "public"."ingredients_per_item" to "authenticated";

grant delete on table "public"."ingredients_per_item" to "service_role";

grant insert on table "public"."ingredients_per_item" to "service_role";

grant references on table "public"."ingredients_per_item" to "service_role";

grant select on table "public"."ingredients_per_item" to "service_role";

grant trigger on table "public"."ingredients_per_item" to "service_role";

grant truncate on table "public"."ingredients_per_item" to "service_role";

grant update on table "public"."ingredients_per_item" to "service_role";

grant delete on table "public"."menu_ingredients" to "anon";

grant insert on table "public"."menu_ingredients" to "anon";

grant references on table "public"."menu_ingredients" to "anon";

grant select on table "public"."menu_ingredients" to "anon";

grant trigger on table "public"."menu_ingredients" to "anon";

grant truncate on table "public"."menu_ingredients" to "anon";

grant update on table "public"."menu_ingredients" to "anon";

grant delete on table "public"."menu_ingredients" to "authenticated";

grant insert on table "public"."menu_ingredients" to "authenticated";

grant references on table "public"."menu_ingredients" to "authenticated";

grant select on table "public"."menu_ingredients" to "authenticated";

grant trigger on table "public"."menu_ingredients" to "authenticated";

grant truncate on table "public"."menu_ingredients" to "authenticated";

grant update on table "public"."menu_ingredients" to "authenticated";

grant delete on table "public"."menu_ingredients" to "service_role";

grant insert on table "public"."menu_ingredients" to "service_role";

grant references on table "public"."menu_ingredients" to "service_role";

grant select on table "public"."menu_ingredients" to "service_role";

grant trigger on table "public"."menu_ingredients" to "service_role";

grant truncate on table "public"."menu_ingredients" to "service_role";

grant update on table "public"."menu_ingredients" to "service_role";

grant delete on table "public"."menu_items" to "anon";

grant insert on table "public"."menu_items" to "anon";

grant references on table "public"."menu_items" to "anon";

grant select on table "public"."menu_items" to "anon";

grant trigger on table "public"."menu_items" to "anon";

grant truncate on table "public"."menu_items" to "anon";

grant update on table "public"."menu_items" to "anon";

grant delete on table "public"."menu_items" to "authenticated";

grant insert on table "public"."menu_items" to "authenticated";

grant references on table "public"."menu_items" to "authenticated";

grant select on table "public"."menu_items" to "authenticated";

grant trigger on table "public"."menu_items" to "authenticated";

grant truncate on table "public"."menu_items" to "authenticated";

grant update on table "public"."menu_items" to "authenticated";

grant delete on table "public"."menu_items" to "service_role";

grant insert on table "public"."menu_items" to "service_role";

grant references on table "public"."menu_items" to "service_role";

grant select on table "public"."menu_items" to "service_role";

grant trigger on table "public"."menu_items" to "service_role";

grant truncate on table "public"."menu_items" to "service_role";

grant update on table "public"."menu_items" to "service_role";

grant delete on table "public"."menu_modifications" to "anon";

grant insert on table "public"."menu_modifications" to "anon";

grant references on table "public"."menu_modifications" to "anon";

grant select on table "public"."menu_modifications" to "anon";

grant trigger on table "public"."menu_modifications" to "anon";

grant truncate on table "public"."menu_modifications" to "anon";

grant update on table "public"."menu_modifications" to "anon";

grant delete on table "public"."menu_modifications" to "authenticated";

grant insert on table "public"."menu_modifications" to "authenticated";

grant references on table "public"."menu_modifications" to "authenticated";

grant select on table "public"."menu_modifications" to "authenticated";

grant trigger on table "public"."menu_modifications" to "authenticated";

grant truncate on table "public"."menu_modifications" to "authenticated";

grant update on table "public"."menu_modifications" to "authenticated";

grant delete on table "public"."menu_modifications" to "service_role";

grant insert on table "public"."menu_modifications" to "service_role";

grant references on table "public"."menu_modifications" to "service_role";

grant select on table "public"."menu_modifications" to "service_role";

grant trigger on table "public"."menu_modifications" to "service_role";

grant truncate on table "public"."menu_modifications" to "service_role";

grant update on table "public"."menu_modifications" to "service_role";

grant delete on table "public"."metrics_popularity" to "anon";

grant insert on table "public"."metrics_popularity" to "anon";

grant references on table "public"."metrics_popularity" to "anon";

grant select on table "public"."metrics_popularity" to "anon";

grant trigger on table "public"."metrics_popularity" to "anon";

grant truncate on table "public"."metrics_popularity" to "anon";

grant update on table "public"."metrics_popularity" to "anon";

grant delete on table "public"."metrics_popularity" to "authenticated";

grant insert on table "public"."metrics_popularity" to "authenticated";

grant references on table "public"."metrics_popularity" to "authenticated";

grant select on table "public"."metrics_popularity" to "authenticated";

grant trigger on table "public"."metrics_popularity" to "authenticated";

grant truncate on table "public"."metrics_popularity" to "authenticated";

grant update on table "public"."metrics_popularity" to "authenticated";

grant delete on table "public"."metrics_popularity" to "service_role";

grant insert on table "public"."metrics_popularity" to "service_role";

grant references on table "public"."metrics_popularity" to "service_role";

grant select on table "public"."metrics_popularity" to "service_role";

grant trigger on table "public"."metrics_popularity" to "service_role";

grant truncate on table "public"."metrics_popularity" to "service_role";

grant update on table "public"."metrics_popularity" to "service_role";

grant delete on table "public"."modifications_per_category" to "anon";

grant insert on table "public"."modifications_per_category" to "anon";

grant references on table "public"."modifications_per_category" to "anon";

grant select on table "public"."modifications_per_category" to "anon";

grant trigger on table "public"."modifications_per_category" to "anon";

grant truncate on table "public"."modifications_per_category" to "anon";

grant update on table "public"."modifications_per_category" to "anon";

grant delete on table "public"."modifications_per_category" to "authenticated";

grant insert on table "public"."modifications_per_category" to "authenticated";

grant references on table "public"."modifications_per_category" to "authenticated";

grant select on table "public"."modifications_per_category" to "authenticated";

grant trigger on table "public"."modifications_per_category" to "authenticated";

grant truncate on table "public"."modifications_per_category" to "authenticated";

grant update on table "public"."modifications_per_category" to "authenticated";

grant delete on table "public"."modifications_per_category" to "service_role";

grant insert on table "public"."modifications_per_category" to "service_role";

grant references on table "public"."modifications_per_category" to "service_role";

grant select on table "public"."modifications_per_category" to "service_role";

grant trigger on table "public"."modifications_per_category" to "service_role";

grant truncate on table "public"."modifications_per_category" to "service_role";

grant update on table "public"."modifications_per_category" to "service_role";

grant delete on table "public"."modifications_per_item" to "anon";

grant insert on table "public"."modifications_per_item" to "anon";

grant references on table "public"."modifications_per_item" to "anon";

grant select on table "public"."modifications_per_item" to "anon";

grant trigger on table "public"."modifications_per_item" to "anon";

grant truncate on table "public"."modifications_per_item" to "anon";

grant update on table "public"."modifications_per_item" to "anon";

grant delete on table "public"."modifications_per_item" to "authenticated";

grant insert on table "public"."modifications_per_item" to "authenticated";

grant references on table "public"."modifications_per_item" to "authenticated";

grant select on table "public"."modifications_per_item" to "authenticated";

grant trigger on table "public"."modifications_per_item" to "authenticated";

grant truncate on table "public"."modifications_per_item" to "authenticated";

grant update on table "public"."modifications_per_item" to "authenticated";

grant delete on table "public"."modifications_per_item" to "service_role";

grant insert on table "public"."modifications_per_item" to "service_role";

grant references on table "public"."modifications_per_item" to "service_role";

grant select on table "public"."modifications_per_item" to "service_role";

grant trigger on table "public"."modifications_per_item" to "service_role";

grant truncate on table "public"."modifications_per_item" to "service_role";

grant update on table "public"."modifications_per_item" to "service_role";

grant delete on table "public"."ordered_modifications" to "anon";

grant insert on table "public"."ordered_modifications" to "anon";

grant references on table "public"."ordered_modifications" to "anon";

grant select on table "public"."ordered_modifications" to "anon";

grant trigger on table "public"."ordered_modifications" to "anon";

grant truncate on table "public"."ordered_modifications" to "anon";

grant update on table "public"."ordered_modifications" to "anon";

grant delete on table "public"."ordered_modifications" to "authenticated";

grant insert on table "public"."ordered_modifications" to "authenticated";

grant references on table "public"."ordered_modifications" to "authenticated";

grant select on table "public"."ordered_modifications" to "authenticated";

grant trigger on table "public"."ordered_modifications" to "authenticated";

grant truncate on table "public"."ordered_modifications" to "authenticated";

grant update on table "public"."ordered_modifications" to "authenticated";

grant delete on table "public"."ordered_modifications" to "service_role";

grant insert on table "public"."ordered_modifications" to "service_role";

grant references on table "public"."ordered_modifications" to "service_role";

grant select on table "public"."ordered_modifications" to "service_role";

grant trigger on table "public"."ordered_modifications" to "service_role";

grant truncate on table "public"."ordered_modifications" to "service_role";

grant update on table "public"."ordered_modifications" to "service_role";

grant delete on table "public"."receipts" to "anon";

grant insert on table "public"."receipts" to "anon";

grant references on table "public"."receipts" to "anon";

grant select on table "public"."receipts" to "anon";

grant trigger on table "public"."receipts" to "anon";

grant truncate on table "public"."receipts" to "anon";

grant update on table "public"."receipts" to "anon";

grant delete on table "public"."receipts" to "authenticated";

grant insert on table "public"."receipts" to "authenticated";

grant references on table "public"."receipts" to "authenticated";

grant select on table "public"."receipts" to "authenticated";

grant trigger on table "public"."receipts" to "authenticated";

grant truncate on table "public"."receipts" to "authenticated";

grant update on table "public"."receipts" to "authenticated";

grant delete on table "public"."receipts" to "service_role";

grant insert on table "public"."receipts" to "service_role";

grant references on table "public"."receipts" to "service_role";

grant select on table "public"."receipts" to "service_role";

grant trigger on table "public"."receipts" to "service_role";

grant truncate on table "public"."receipts" to "service_role";

grant update on table "public"."receipts" to "service_role";

grant delete on table "public"."store_franchise" to "anon";

grant insert on table "public"."store_franchise" to "anon";

grant references on table "public"."store_franchise" to "anon";

grant select on table "public"."store_franchise" to "anon";

grant trigger on table "public"."store_franchise" to "anon";

grant truncate on table "public"."store_franchise" to "anon";

grant update on table "public"."store_franchise" to "anon";

grant delete on table "public"."store_franchise" to "authenticated";

grant insert on table "public"."store_franchise" to "authenticated";

grant references on table "public"."store_franchise" to "authenticated";

grant select on table "public"."store_franchise" to "authenticated";

grant trigger on table "public"."store_franchise" to "authenticated";

grant truncate on table "public"."store_franchise" to "authenticated";

grant update on table "public"."store_franchise" to "authenticated";

grant delete on table "public"."store_franchise" to "service_role";

grant insert on table "public"."store_franchise" to "service_role";

grant references on table "public"."store_franchise" to "service_role";

grant select on table "public"."store_franchise" to "service_role";

grant trigger on table "public"."store_franchise" to "service_role";

grant truncate on table "public"."store_franchise" to "service_role";

grant update on table "public"."store_franchise" to "service_role";

grant delete on table "public"."store_inventory" to "anon";

grant insert on table "public"."store_inventory" to "anon";

grant references on table "public"."store_inventory" to "anon";

grant select on table "public"."store_inventory" to "anon";

grant trigger on table "public"."store_inventory" to "anon";

grant truncate on table "public"."store_inventory" to "anon";

grant update on table "public"."store_inventory" to "anon";

grant delete on table "public"."store_inventory" to "authenticated";

grant insert on table "public"."store_inventory" to "authenticated";

grant references on table "public"."store_inventory" to "authenticated";

grant select on table "public"."store_inventory" to "authenticated";

grant trigger on table "public"."store_inventory" to "authenticated";

grant truncate on table "public"."store_inventory" to "authenticated";

grant update on table "public"."store_inventory" to "authenticated";

grant delete on table "public"."store_inventory" to "service_role";

grant insert on table "public"."store_inventory" to "service_role";

grant references on table "public"."store_inventory" to "service_role";

grant select on table "public"."store_inventory" to "service_role";

grant trigger on table "public"."store_inventory" to "service_role";

grant truncate on table "public"."store_inventory" to "service_role";

grant update on table "public"."store_inventory" to "service_role";

grant delete on table "public"."store_locations" to "anon";

grant insert on table "public"."store_locations" to "anon";

grant references on table "public"."store_locations" to "anon";

grant select on table "public"."store_locations" to "anon";

grant trigger on table "public"."store_locations" to "anon";

grant truncate on table "public"."store_locations" to "anon";

grant update on table "public"."store_locations" to "anon";

grant delete on table "public"."store_locations" to "authenticated";

grant insert on table "public"."store_locations" to "authenticated";

grant references on table "public"."store_locations" to "authenticated";

grant select on table "public"."store_locations" to "authenticated";

grant trigger on table "public"."store_locations" to "authenticated";

grant truncate on table "public"."store_locations" to "authenticated";

grant update on table "public"."store_locations" to "authenticated";

grant delete on table "public"."store_locations" to "service_role";

grant insert on table "public"."store_locations" to "service_role";

grant references on table "public"."store_locations" to "service_role";

grant select on table "public"."store_locations" to "service_role";

grant trigger on table "public"."store_locations" to "service_role";

grant truncate on table "public"."store_locations" to "service_role";

grant update on table "public"."store_locations" to "service_role";

grant delete on table "public"."suppliers" to "anon";

grant insert on table "public"."suppliers" to "anon";

grant references on table "public"."suppliers" to "anon";

grant select on table "public"."suppliers" to "anon";

grant trigger on table "public"."suppliers" to "anon";

grant truncate on table "public"."suppliers" to "anon";

grant update on table "public"."suppliers" to "anon";

grant delete on table "public"."suppliers" to "authenticated";

grant insert on table "public"."suppliers" to "authenticated";

grant references on table "public"."suppliers" to "authenticated";

grant select on table "public"."suppliers" to "authenticated";

grant trigger on table "public"."suppliers" to "authenticated";

grant truncate on table "public"."suppliers" to "authenticated";

grant update on table "public"."suppliers" to "authenticated";

grant delete on table "public"."suppliers" to "service_role";

grant insert on table "public"."suppliers" to "service_role";

grant references on table "public"."suppliers" to "service_role";

grant select on table "public"."suppliers" to "service_role";

grant trigger on table "public"."suppliers" to "service_role";

grant truncate on table "public"."suppliers" to "service_role";

grant update on table "public"."suppliers" to "service_role";


