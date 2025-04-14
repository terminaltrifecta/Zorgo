create table "public"."popularity" (
    "item_id" integer not null,
    "total_quantity" integer not null
);

alter table "public"."orders" add column "promo_code" bigint;

CREATE UNIQUE INDEX popularity_pkey ON public.popularity USING btree (item_id);

alter table "public"."popularity" add constraint "popularity_pkey" PRIMARY KEY using index "popularity_pkey";

alter table "public"."orders" add constraint "orders_promo_code_fkey" FOREIGN KEY (promo_code) REFERENCES promotions(id) not valid;

alter table "public"."orders" validate constraint "orders_promo_code_fkey";

alter table "public"."popularity" add constraint "fk_item_id" FOREIGN KEY (item_id) REFERENCES items(item_id) not valid;

alter table "public"."popularity" validate constraint "fk_item_id";

grant delete on table "public"."popularity" to "anon";

grant insert on table "public"."popularity" to "anon";

grant references on table "public"."popularity" to "anon";

grant select on table "public"."popularity" to "anon";

grant trigger on table "public"."popularity" to "anon";

grant truncate on table "public"."popularity" to "anon";

grant update on table "public"."popularity" to "anon";

grant delete on table "public"."popularity" to "authenticated";

grant insert on table "public"."popularity" to "authenticated";

grant references on table "public"."popularity" to "authenticated";

grant select on table "public"."popularity" to "authenticated";

grant trigger on table "public"."popularity" to "authenticated";

grant truncate on table "public"."popularity" to "authenticated";

grant update on table "public"."popularity" to "authenticated";

grant delete on table "public"."popularity" to "service_role";

grant insert on table "public"."popularity" to "service_role";

grant references on table "public"."popularity" to "service_role";

grant select on table "public"."popularity" to "service_role";

grant trigger on table "public"."popularity" to "service_role";

grant truncate on table "public"."popularity" to "service_role";

grant update on table "public"."popularity" to "service_role";