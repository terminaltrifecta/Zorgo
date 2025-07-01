alter table "staging"."promotions" drop constraint "promotions_discount_applies_to_fkey";

alter table "staging"."promotions" drop column "discount_applies_to";

alter table "staging"."promotions" drop column "schedule_value";

alter table "staging"."promotions" add column "day" integer[];

alter table "staging"."promotions" add column "end_date" timestamp with time zone;

alter table "staging"."promotions" add column "end_time" timestamp with time zone;

alter table "staging"."promotions" add column "quantity_discount_applies_to" bigint;

alter table "staging"."promotions" add column "start_date" timestamp with time zone;

alter table "staging"."promotions" add column "start_time" timestamp with time zone;

alter table "staging"."promotions" add constraint "always_schedule_check" CHECK (((schedule_type <> 'schedule'::text) OR ((start_date IS NOT NULL) AND (end_date IS NOT NULL)))) not valid;

alter table "staging"."promotions" validate constraint "always_schedule_check";

alter table "staging"."promotions" add constraint "promotions_schedule_type_check" CHECK ((schedule_type = ANY (ARRAY['daily'::text, 'weekly'::text, 'monthly'::text, 'always'::text, 'schedule'::text]))) not valid;

alter table "staging"."promotions" validate constraint "promotions_schedule_type_check";


