alter table "public"."modifications_per_category" add constraint "modifications_per_category_category_id_fkey" FOREIGN KEY (category_id) REFERENCES _item_category(category_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."modifications_per_category" validate constraint "modifications_per_category_category_id_fkey";

alter table "public"."modifications_per_category" add constraint "modifications_per_category_modification_id_fkey" FOREIGN KEY (modification_id) REFERENCES menu_modifications(modification_id) ON UPDATE CASCADE ON DELETE SET NULL not valid;

alter table "public"."modifications_per_category" validate constraint "modifications_per_category_modification_id_fkey";


