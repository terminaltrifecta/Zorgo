// Quick schema analyzer for staging database
// Add this to your kiosk app temporarily and run it

import { supabase } from './app/supabase/supabase';

export async function analyzeSchema() {
  console.log('🔍 Analyzing staging schema...');
  
  const tables = ['customers', 'items', 'orders', 'order_items', 'user_taste_vectors', 'item_vectors'];
  
  for (const table of tables) {
    console.log(`\n📋 Checking staging.${table}:`);
    
    try {
      // Get one record to see structure
      const { data, error } = await supabase
        .schema('staging')
        .from(table)
        .select('*')
        .limit(1);
      
      if (error) {
        console.log(`❌ ${error.message}`);
      } else if (data && data.length > 0) {
        console.log(`✅ Columns:`, Object.keys(data[0]));
        console.log(`📝 Sample:`, data[0]);
      } else {
        console.log(`✅ Table exists but empty`);
      }
      
      // Get count
      const { count } = await supabase
        .schema('staging')
        .from(table)
        .select('*', { count: 'exact', head: true });
      
      console.log(`📊 Rows: ${count}`);
      
    } catch (err) {
      console.log(`❌ Error: ${err.message}`);
    }
  }
}

// Uncomment to run:
// analyzeSchema();