revoke delete on table "public"."spatial_ref_sys" from "anon";

revoke insert on table "public"."spatial_ref_sys" from "anon";

revoke references on table "public"."spatial_ref_sys" from "anon";

revoke select on table "public"."spatial_ref_sys" from "anon";

revoke trigger on table "public"."spatial_ref_sys" from "anon";

revoke truncate on table "public"."spatial_ref_sys" from "anon";

revoke update on table "public"."spatial_ref_sys" from "anon";

revoke delete on table "public"."spatial_ref_sys" from "authenticated";

revoke insert on table "public"."spatial_ref_sys" from "authenticated";

revoke references on table "public"."spatial_ref_sys" from "authenticated";

revoke select on table "public"."spatial_ref_sys" from "authenticated";

revoke trigger on table "public"."spatial_ref_sys" from "authenticated";

revoke truncate on table "public"."spatial_ref_sys" from "authenticated";

revoke update on table "public"."spatial_ref_sys" from "authenticated";

revoke delete on table "public"."spatial_ref_sys" from "postgres";

revoke insert on table "public"."spatial_ref_sys" from "postgres";

revoke references on table "public"."spatial_ref_sys" from "postgres";

revoke select on table "public"."spatial_ref_sys" from "postgres";

revoke trigger on table "public"."spatial_ref_sys" from "postgres";

revoke truncate on table "public"."spatial_ref_sys" from "postgres";

revoke update on table "public"."spatial_ref_sys" from "postgres";

revoke delete on table "public"."spatial_ref_sys" from "service_role";

revoke insert on table "public"."spatial_ref_sys" from "service_role";

revoke references on table "public"."spatial_ref_sys" from "service_role";

revoke select on table "public"."spatial_ref_sys" from "service_role";

revoke trigger on table "public"."spatial_ref_sys" from "service_role";

revoke truncate on table "public"."spatial_ref_sys" from "service_role";

revoke update on table "public"."spatial_ref_sys" from "service_role";

alter table "public"."promotions" add column "customer_id" integer;

alter table "public"."promotions" add column "description" text;

alter table "public"."promotions" add column "discount_type" text not null;

alter table "public"."promotions" add column "discount_value" double precision not null;

alter table "public"."promotions" add column "end_date" timestamp without time zone not null;

alter table "public"."promotions" add column "franchise_id" integer;

alter table "public"."promotions" add column "item_id" integer;

alter table "public"."promotions" add column "location_id" integer;

alter table "public"."promotions" add column "name" text not null;

alter table "public"."promotions" add column "start_date" timestamp without time zone not null;

alter table "public"."temporary_orders" alter column "time_created" set default now();

alter table "public"."promotions" add constraint "check_franchise_or_location" CHECK ((((franchise_id IS NOT NULL) AND (location_id IS NULL)) OR ((franchise_id IS NULL) AND (location_id IS NOT NULL)) OR ((franchise_id IS NULL) AND (location_id IS NULL)))) not valid;

alter table "public"."promotions" validate constraint "check_franchise_or_location";

alter table "public"."promotions" add constraint "fk_customer" FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE SET NULL not valid;

alter table "public"."promotions" validate constraint "fk_customer";

alter table "public"."promotions" add constraint "fk_franchise" FOREIGN KEY (franchise_id) REFERENCES franchise(franchise_id) ON DELETE SET NULL not valid;

alter table "public"."promotions" validate constraint "fk_franchise";

alter table "public"."promotions" add constraint "fk_item" FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE SET NULL not valid;

alter table "public"."promotions" validate constraint "fk_item";

alter table "public"."promotions" add constraint "fk_location" FOREIGN KEY (location_id) REFERENCES locations(location_id) ON DELETE SET NULL not valid;

alter table "public"."promotions" validate constraint "fk_location";

alter table "public"."promotions" add constraint "promotions_discount_type_check" CHECK ((discount_type = ANY (ARRAY['percentage'::text, 'fixed'::text]))) not valid;

alter table "public"."promotions" validate constraint "promotions_discount_type_check";


