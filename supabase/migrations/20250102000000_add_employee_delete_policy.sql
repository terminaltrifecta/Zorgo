-- Add missing DELETE policy for employees table
-- This allows authenticated users to delete employees

CREATE POLICY "delete for auth users on employees" 
ON "staging"."employees" 
FOR DELETE 
TO "authenticated" 
USING (true); 