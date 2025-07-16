// supabase.js
import { createClient } from '@supabase/supabase-js';
// only pull from schema transition
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  db: {
    schema: 'transition',
  },
});
