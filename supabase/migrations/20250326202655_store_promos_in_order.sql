alter table "public"."orders" add column "promotion_id" bigint;

alter table "public"."temporary_orders" add column "promotion_id" bigint;

alter table "public"."orders" add constraint "orders_promotion_id_fkey" FOREIGN KEY (promotion_id) REFERENCES promotions(id) not valid;

alter table "public"."orders" validate constraint "orders_promotion_id_fkey";

alter table "public"."temporary_orders" add constraint "temporary_orders_promotion_id_fkey" FOREIGN KEY (promotion_id) REFERENCES promotions(id) not valid;

alter table "public"."temporary_orders" validate constraint "temporary_orders_promotion_id_fkey";


