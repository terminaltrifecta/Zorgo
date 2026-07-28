-- Fix RLS policies for franchise_branding table
-- These policies use the permissions table instead of franchises.manager_id
-- to work with the franchise selector system

-- Ensure RLS is enabled on the table
ALTER TABLE "public"."franchise_branding" ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (in case they were created before)
DROP POLICY IF EXISTS "Managers can update designs for their franchise" ON "public"."franchise_branding";
DROP POLICY IF EXISTS "Users with permissions can read franchise branding" ON "public"."franchise_branding";
DROP POLICY IF EXISTS "Users with permissions can insert franchise branding" ON "public"."franchise_branding";
DROP POLICY IF EXISTS "Users with permissions can update franchise branding" ON "public"."franchise_branding";

-- SELECT policy: Users with permissions to a franchise can read its branding
CREATE POLICY "Users with permissions can read franchise branding"
ON "public"."franchise_branding"
FOR SELECT
TO "authenticated"
USING (
  EXISTS (
    SELECT 1
    FROM "public"."permissions"
    WHERE "permissions"."user_id" = "auth"."uid"()
      AND "permissions"."franchise_id" = "franchise_branding"."franchise_id"
  )
);

-- INSERT policy: Users with permissions to a franchise can create its branding
CREATE POLICY "Users with permissions can insert franchise branding"
ON "public"."franchise_branding"
FOR INSERT
TO "authenticated"
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM "public"."permissions"
    WHERE "permissions"."user_id" = "auth"."uid"()
      AND "permissions"."franchise_id" = "franchise_branding"."franchise_id"
  )
);

-- UPDATE policy: Users with permissions to a franchise can update its branding
CREATE POLICY "Users with permissions can update franchise branding"
ON "public"."franchise_branding"
FOR UPDATE
TO "authenticated"
USING (
  EXISTS (
    SELECT 1
    FROM "public"."permissions"
    WHERE "permissions"."user_id" = "auth"."uid"()
      AND "permissions"."franchise_id" = "franchise_branding"."franchise_id"
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM "public"."permissions"
    WHERE "permissions"."user_id" = "auth"."uid"()
      AND "permissions"."franchise_id" = "franchise_branding"."franchise_id"
  )
);

