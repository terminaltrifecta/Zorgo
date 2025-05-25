alter table "public"."orders" add column if not exists "promotion_id" bigint;

alter table "public"."temporary_orders" add column if not exists "promotion_id" bigint;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'orders_promotion_id_fkey' 
        AND conrelid = 'public.orders'::regclass
    ) THEN
        ALTER TABLE "public"."orders" ADD CONSTRAINT "orders_promotion_id_fkey" FOREIGN KEY (promotion_id) REFERENCES promotions(id) NOT VALID;
    END IF;
END $$;

alter table "public"."orders" validate constraint "orders_promotion_id_fkey";

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint 
        WHERE conname = 'temporary_orders_promotion_id_fkey' 
        AND conrelid = 'public.temporary_orders'::regclass
    ) THEN
        ALTER TABLE "public"."temporary_orders" ADD CONSTRAINT "temporary_orders_promotion_id_fkey" FOREIGN KEY (promotion_id) REFERENCES promotions(id) NOT VALID;
    END IF;
END $$;

alter table "public"."temporary_orders" validate constraint "temporary_orders_promotion_id_fkey";