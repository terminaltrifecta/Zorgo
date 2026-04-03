import "dotenv/config";
import { createBackendSupabase } from "@zorgo/backend";

if (process.env.NODE_ENV === "production") {
	console.error("Refusing to run seed script in production.");
	process.exit(1);
}

const FRANCHISE_ID = 11;
const LOCATION_ID = 15;
const VECTOR_SIZE = 336;

const sb = createBackendSupabase("seed-inventory");

const INGREDIENT_NAMES = [
	"Beef Steak",
	"Chicken Breast",
	"White Rice",
	"Pinto Beans",
	"Shredded Cheese",
	"Lettuce",
	"Tomatoes",
	"Flour Tortillas",
];

const COMPONENT_DEFS = [
	{ name: "Carne Asada Burrito", typeId: 1 },
	{ name: "Chicken Taco", typeId: 1 },
	{ name: "Burrito Bowl", typeId: 1 },
	{ name: "Cheese Quesadilla", typeId: 1 },
	{ name: "Loaded Nachos", typeId: 1 },
];

// component → ingredient mappings with grams_per_serving
// null = leave at 0 to trigger AI estimation
const RECIPE: Record<string, Record<string, number | null>> = {
	"Carne Asada Burrito": { "Beef Steak": 180, "White Rice": 120, "Pinto Beans": 80, "Flour Tortillas": 90 },
	"Chicken Taco": { "Chicken Breast": 100, "Lettuce": 30, "Tomatoes": 25, "Flour Tortillas": 45 },
	"Burrito Bowl": { "Chicken Breast": 150, "White Rice": 180, "Pinto Beans": 100, "Lettuce": 40 },
	"Cheese Quesadilla": { "Shredded Cheese": 80, "Flour Tortillas": 90, "Chicken Breast": null },
	"Loaded Nachos": { "Shredded Cheese": 60, "Pinto Beans": 70, "Tomatoes": null, "Jalapeños": 20 },
};

// comfortable stock levels (what a delivery restocks to)
const RESTOCK_LEVELS: Record<string, number> = {
	"Beef Steak": 12000,
	"Chicken Breast": 10000,
	"White Rice": 15000,
	"Pinto Beans": 8000,
	"Shredded Cheese": 5000,
	"Lettuce": 4000,
	"Tomatoes": 6000,
	"Flour Tortillas": 8000,
};

// items we want LOW for alert testing
const LOW_STOCK_OVERRIDES: Record<string, number> = {
	"Shredded Cheese": 400,
	"Lettuce": 300,
};

function daysAgo(n: number, hour = 10, min = 0): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	d.setHours(hour, min, 0, 0);
	return d.toISOString();
}

function jitter(base: number, pct = 0.15): number {
	return Math.round(base * (1 + (Math.random() * 2 - 1) * pct));
}

async function upsertZorgoIngredient(name: string): Promise<number> {
	const { data: existing } = await sb
		.from("zorgo_ingredients")
		.select("id")
		.ilike("name", name)
		.maybeSingle();
	if (existing) return existing.id;

	const { data, error } = await sb
		.from("zorgo_ingredients")
		.upsert({ name }, { onConflict: "name" })
		.select("id")
		.single();
	if (error) {
		// sequence conflict — retry with explicit id above max
		const { data: maxRow } = await sb
			.from("zorgo_ingredients")
			.select("id")
			.order("id", { ascending: false })
			.limit(1)
			.single();
		const nextId = (maxRow?.id ?? 0) + 1000 + Math.floor(Math.random() * 1000);
		const { data: retry, error: retryErr } = await sb
			.from("zorgo_ingredients")
			.insert({ id: nextId, name })
			.select("id")
			.single();
		if (retryErr) throw new Error(`zorgo_ingredients insert "${name}": ${retryErr.message}`);
		return retry.id;
	}
	return data.id;
}

async function upsertIngredient(zorgoIngredientId: number): Promise<number> {
	const { data: existing } = await sb
		.from("ingredients")
		.select("id")
		.eq("zorgo_ingredient_id", zorgoIngredientId)
		.eq("franchise_id", FRANCHISE_ID)
		.maybeSingle();
	if (existing) return existing.id;

	const { data, error } = await sb
		.from("ingredients")
		.insert({ zorgo_ingredient_id: zorgoIngredientId, franchise_id: FRANCHISE_ID, is_processed: false })
		.select("id")
		.single();
	if (error) throw new Error(`ingredients insert: ${error.message}`);
	return data.id;
}

async function upsertLocationIngredient(ingredientId: number, initialQty: number): Promise<number> {
	const { data: existing } = await sb
		.from("location_ingredients")
		.select("location_ingredient_id")
		.eq("location_id", LOCATION_ID)
		.eq("ingredient_id", ingredientId)
		.maybeSingle();
	if (existing) return existing.location_ingredient_id;

	const { data, error } = await sb
		.from("location_ingredients")
		.insert({
			location_id: LOCATION_ID,
			ingredient_id: ingredientId,
			current_quantity: initialQty,
			low_threshold: 500,
			preferred_display_unit: "g",
		})
		.select("location_ingredient_id")
		.single();
	if (error) throw new Error(`location_ingredients insert: ${error.message}`);
	return data.location_ingredient_id;
}

async function upsertComponent(name: string, typeId: number): Promise<number> {
	const { data: existing } = await sb
		.from("components")
		.select("id")
		.eq("name", name)
		.eq("franchise_id", FRANCHISE_ID)
		.maybeSingle();
	if (existing) return existing.id;

	const { data, error } = await sb
		.from("components")
		.insert({
			name,
			franchise_id: FRANCHISE_ID,
			component_type_id: typeId,
			prep_ahead: false,
		})
		.select("id")
		.single();
	if (error) throw new Error(`components insert "${name}": ${error.message}`);
	return data.id;
}

async function upsertLocationComponent(componentId: number, initialQty: number): Promise<number> {
	const { data: existing } = await sb
		.from("location_components")
		.select("location_component_id")
		.eq("location_id", LOCATION_ID)
		.eq("component_id", componentId)
		.maybeSingle();
	if (existing) return existing.location_component_id;

	const { data, error } = await sb
		.from("location_components")
		.insert({
			location_id: LOCATION_ID,
			component_id: componentId,
			current_quantity_grams: initialQty,
			low_threshold: 500,
		})
		.select("location_component_id")
		.single();
	if (error) throw new Error(`location_components insert: ${error.message}`);
	return data.location_component_id;
}

async function upsertComponentIngredient(componentId: number, ingredientId: number, grams: number) {
	const { data: existing } = await sb
		.from("component_ingredients")
		.select("component_id")
		.eq("component_id", componentId)
		.eq("ingredient_id", ingredientId)
		.maybeSingle();

	if (existing) {
		await sb
			.from("component_ingredients")
			.update({ grams_per_serving: grams })
			.eq("component_id", componentId)
			.eq("ingredient_id", ingredientId);
	} else {
		const { error } = await sb
			.from("component_ingredients")
			.insert({ component_id: componentId, ingredient_id: ingredientId, grams_per_serving: grams });
		if (error) throw new Error(`component_ingredients insert: ${error.message}`);
	}
}

interface IngredientRef {
	name: string;
	zorgoId: number;
	ingredientId: number;
	locationIngredientId: number;
}

interface ComponentRef {
	name: string;
	componentId: number;
	locationComponentId: number;
}

// daily usage rates per ingredient (grams consumed per day, average)
const DAILY_USAGE: Record<string, number> = {
	"Beef Steak": 900,
	"Chicken Breast": 800,
	"White Rice": 1200,
	"Pinto Beans": 600,
	"Shredded Cheese": 500,
	"Lettuce": 400,
	"Tomatoes": 350,
	"Flour Tortillas": 700,
};

function buildTransactions(
	ingredients: IngredientRef[],
): { rows: any[]; finalStocks: Map<string, number> } {
	const rows: any[] = [];
	const stocks = new Map<string, number>();

	for (const ing of ingredients) {
		stocks.set(ing.name, 0);
	}

	// Day 0 = 21 days ago: initial delivery for all ingredients
	for (const ing of ingredients) {
		const qty = RESTOCK_LEVELS[ing.name] ?? 8000;
		stocks.set(ing.name, qty);
		rows.push({
			location_id: LOCATION_ID,
			franchise_id: FRANCHISE_ID,
			reference_type: "ingredient",
			reference_id: ing.locationIngredientId,
			reference_name: ing.name,
			transaction_type: "supplier_delivery",
			quantity_change: qty,
			current_stock: qty,
			display_unit: "g",
			created_at: daysAgo(21, 8),
		});
	}

	// Simulate 21 days of activity
	for (let day = 20; day >= 0; day--) {
		const dow = new Date(daysAgo(day)).getDay();
		const isWeekend = dow === 0 || dow === 5 || dow === 6;
		const orderMultiplier = isWeekend ? 1.4 : 1.0;

		// Order deductions: 5-8 orders per day spread across hours
		const ordersToday = Math.round((5 + Math.random() * 3) * orderMultiplier);
		for (let o = 0; o < ordersToday; o++) {
			const hour = 11 + Math.floor(Math.random() * 10);
			const min = Math.floor(Math.random() * 60);

			// Pick 1-3 random ingredients to deduct (simulating different menu items ordered)
			const count = 1 + Math.floor(Math.random() * 3);
			const shuffled = [...ingredients].sort(() => Math.random() - 0.5).slice(0, count);

			for (const ing of shuffled) {
				const dailyRate = DAILY_USAGE[ing.name] ?? 500;
				const perOrder = dailyRate / 6;
				const deduction = jitter(perOrder, 0.3);
				const current = stocks.get(ing.name)!;
				const newStock = Math.max(0, current - deduction);
				stocks.set(ing.name, newStock);

				rows.push({
					location_id: LOCATION_ID,
					franchise_id: FRANCHISE_ID,
					reference_type: "ingredient",
					reference_id: ing.locationIngredientId,
					reference_name: ing.name,
					transaction_type: "order_deduction",
					quantity_change: -(current - newStock),
					current_stock: newStock,
					display_unit: "g",
					created_at: daysAgo(day, hour, min),
				});
			}
		}

		// Supplier deliveries every ~5 days (days 16, 11, 6, 1)
		if ([16, 11, 6, 1].includes(day)) {
			for (const ing of ingredients) {
				const restockTo = jitter(RESTOCK_LEVELS[ing.name] ?? 8000, 0.1);
				const current = stocks.get(ing.name)!;
				const delta = restockTo - current;
				if (delta <= 0) continue;
				stocks.set(ing.name, restockTo);

				rows.push({
					location_id: LOCATION_ID,
					franchise_id: FRANCHISE_ID,
					reference_type: "ingredient",
					reference_id: ing.locationIngredientId,
					reference_name: ing.name,
					transaction_type: "supplier_delivery",
					quantity_change: delta,
					current_stock: restockTo,
					display_unit: "g",
					created_at: daysAgo(day, 7, 30),
				});
			}
		}

		// Manual corrections on specific days
		if ([18, 14, 10, 8, 5, 3, 2].includes(day)) {
			// Correct 1-2 ingredients per correction day
			const toCorrect = [...ingredients].sort(() => Math.random() - 0.5).slice(0, 2);
			for (const ing of toCorrect) {
				const current = stocks.get(ing.name)!;
				const corrected = Math.round(current * (0.85 + Math.random() * 0.25));
				const delta = corrected - current;
				stocks.set(ing.name, corrected);

				rows.push({
					location_id: LOCATION_ID,
					franchise_id: FRANCHISE_ID,
					reference_type: "ingredient",
					reference_id: ing.locationIngredientId,
					reference_name: ing.name,
					transaction_type: "manual_correction",
					quantity_change: delta,
					current_stock: corrected,
					display_unit: "g",
					notes: `Physical count adjustment`,
					created_at: daysAgo(day, 15, 0),
				});
			}
		}

		// Occasional waste (days 17, 9, 4)
		if ([17, 9, 4].includes(day)) {
			const ing = ingredients[Math.floor(Math.random() * ingredients.length)];
			const wasteAmt = jitter(300, 0.5);
			const current = stocks.get(ing.name)!;
			const newStock = Math.max(0, current - wasteAmt);
			stocks.set(ing.name, newStock);

			rows.push({
				location_id: LOCATION_ID,
				franchise_id: FRANCHISE_ID,
				reference_type: "ingredient",
				reference_id: ing.locationIngredientId,
				reference_name: ing.name,
				transaction_type: "waste",
				quantity_change: -(current - newStock),
				current_stock: newStock,
				display_unit: "g",
				notes: "Spoilage",
				created_at: daysAgo(day, 16, 0),
			});
		}
	}

	// Apply low-stock overrides for alert testing
	for (const [name, target] of Object.entries(LOW_STOCK_OVERRIDES)) {
		stocks.set(name, target);
	}

	return { rows, finalStocks: stocks };
}

function buildUsageVectors(ingredients: IngredientRef[]): any[] {
	const vectors: any[] = [];

	for (const ing of ingredients) {
		const dailyRate = DAILY_USAGE[ing.name] ?? 500;
		const perSlot = dailyRate / 48;
		const vector = new Array(VECTOR_SIZE).fill(0);
		const sampleCounts = new Array(VECTOR_SIZE).fill(0);

		for (let day = 0; day < 7; day++) {
			const isWeekend = day === 0 || day === 5 || day === 6;
			const mult = isWeekend ? 1.4 : 1.0;

			for (let h = 0; h < 24; h++) {
				// Restaurant hours roughly 10am-10pm UTC (adjust for typical open hours)
				let hourMult = 0;
				if (h >= 11 && h <= 14) hourMult = 1.5; // lunch rush
				else if (h >= 17 && h <= 21) hourMult = 1.3; // dinner
				else if (h >= 10 && h <= 22) hourMult = 0.6; // open but slow
				// else 0 = closed

				for (let half = 0; half < 2; half++) {
					const slot = day * 48 + h * 2 + half;
					vector[slot] = jitter(perSlot * mult * hourMult, 0.2);
					sampleCounts[slot] = 10 + Math.floor(Math.random() * 5);
				}
			}
		}

		vectors.push({
			location_id: LOCATION_ID,
			reference_type: "ingredient",
			reference_id: ing.locationIngredientId,
			vector,
			sample_counts: sampleCounts,
			updated_at: new Date().toISOString(),
		});
	}

	return vectors;
}

async function main() {
	console.log("Seeding inventory data for franchise", FRANCHISE_ID, "location", LOCATION_ID);

	// 1. Ingredients
	console.log("\n--- Ingredients ---");
	const ingredientRefs: IngredientRef[] = [];
	for (const name of INGREDIENT_NAMES) {
		const zorgoId = await upsertZorgoIngredient(name);
		const ingredientId = await upsertIngredient(zorgoId);
		const locIngId = await upsertLocationIngredient(ingredientId, RESTOCK_LEVELS[name] ?? 8000);
		ingredientRefs.push({ name, zorgoId, ingredientId, locationIngredientId: locIngId });
		console.log(`  ${name}: zorgo=${zorgoId}, ing=${ingredientId}, locIng=${locIngId}`);
	}

	// 2. Components
	console.log("\n--- Components ---");
	const componentRefs: ComponentRef[] = [];
	for (const def of COMPONENT_DEFS) {
		const componentId = await upsertComponent(def.name, def.typeId);
		const locCompId = await upsertLocationComponent(componentId, 5000);
		componentRefs.push({ name: def.name, componentId, locationComponentId: locCompId });
		console.log(`  ${def.name}: comp=${componentId}, locComp=${locCompId}`);
	}

	// 3. Component-Ingredient mappings
	console.log("\n--- Component-Ingredient Mappings ---");
	const ingredientByName = new Map(ingredientRefs.map((r) => [r.name, r]));
	for (const comp of componentRefs) {
		const recipe = RECIPE[comp.name];
		if (!recipe) continue;
		for (const [ingName, grams] of Object.entries(recipe)) {
			const ing = ingredientByName.get(ingName);
			if (!ing) {
				console.log(`  SKIP: ${ingName} not found for ${comp.name}`);
				continue;
			}
			await upsertComponentIngredient(comp.componentId, ing.ingredientId, grams ?? 0);
			console.log(`  ${comp.name} → ${ingName}: ${grams ?? "0 (AI pending)"}`);
		}
	}

	// 4. Transactions
	console.log("\n--- Transactions ---");
	const { rows: txRows, finalStocks } = buildTransactions(ingredientRefs);
	console.log(`  Generated ${txRows.length} transactions`);

	// Sort by created_at for correct ordering
	txRows.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

	// Insert in batches of 50
	for (let i = 0; i < txRows.length; i += 50) {
		const batch = txRows.slice(i, i + 50);
		const { error } = await sb.from("inventory_transactions").insert(batch);
		if (error) {
			console.error(`  Batch ${i}-${i + batch.length} failed:`, error.message);
		}
	}
	console.log(`  Inserted ${txRows.length} transactions`);

	// Update final stock levels (including low-stock overrides)
	for (const ing of ingredientRefs) {
		const finalStock = finalStocks.get(ing.name) ?? 0;
		await sb
			.from("location_ingredients")
			.update({ current_quantity: finalStock })
			.eq("location_ingredient_id", ing.locationIngredientId);
		console.log(`  ${ing.name} final stock: ${finalStock}g`);
	}

	// 5. Usage vectors
	console.log("\n--- Usage Vectors ---");
	const vectors = buildUsageVectors(ingredientRefs);
	for (const vec of vectors) {
		const { data: existing } = await sb
			.from("usage_vectors")
			.select("id")
			.eq("location_id", LOCATION_ID)
			.eq("reference_type", vec.reference_type)
			.eq("reference_id", vec.reference_id)
			.maybeSingle();

		if (existing) {
			await sb
				.from("usage_vectors")
				.update({ vector: vec.vector, sample_counts: vec.sample_counts, updated_at: vec.updated_at })
				.eq("id", existing.id);
		} else {
			const { error } = await sb.from("usage_vectors").insert(vec);
			if (error) console.error(`  Vector insert failed:`, error.message);
		}
	}
	console.log(`  Inserted ${vectors.length} usage vectors`);

	// Summary
	console.log("\n=== Seed Complete ===");
	console.log(`  Ingredients: ${ingredientRefs.length}`);
	console.log(`  Components: ${componentRefs.length}`);
	console.log(`  Transactions: ${txRows.length}`);
	console.log(`  Usage vectors: ${vectors.length}`);
	console.log(`  Low-stock items (for alerts): ${Object.keys(LOW_STOCK_OVERRIDES).join(", ")}`);
	console.log(`  AI estimation pending: Cheese Quesadilla→Chicken Breast, Loaded Nachos→Tomatoes`);
	console.log("\nNext steps:");
	console.log("  1. Refresh /inventory to see the data");
	console.log("  2. To test AI estimation, POST /inventory/component-ingredients for Cheese Quesadilla or Loaded Nachos");

	process.exit(0);
}

main().catch((err) => {
	console.error("Seed failed:", err);
	process.exit(1);
});
