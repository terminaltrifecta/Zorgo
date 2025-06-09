alter table "public"."menu_ingredients" drop column "cost_per_kg";

alter table "public"."menu_ingredients" add column "franchise_id" bigint;

alter table "public"."menu_items" drop column "ingredients";

alter table "public"."menu_modifications" add column "category_id" bigint;

alter table "public"."menu_modifications" add column "item_id" bigint;

alter table "public"."menu_ingredients" add constraint "menu_ingredients_franchise_id_fkey" FOREIGN KEY (franchise_id) REFERENCES store_franchise(franchise_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."menu_ingredients" validate constraint "menu_ingredients_franchise_id_fkey";


