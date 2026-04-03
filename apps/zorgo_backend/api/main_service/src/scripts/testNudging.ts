import "dotenv/config";
import { createBackendSupabase } from "@zorgo/backend";
import { runNudgingForLocation } from "../inventory/nudging";
import { computeConfidenceForLocation } from "../inventory/confidence";

if (process.env.NODE_ENV === "production") {
	console.error("Refusing to run test script in production.");
	process.exit(1);
}

const FRANCHISE_ID = 11;
const LOCATION_ID = 15;

const sb = createBackendSupabase("test-nudging");

function daysAgo(n: number, hour = 10, min = 0): string {
	const d = new Date();
	d.setDate(d.getDate() - n);
	d.setHours(hour, min, 0, 0);
	return d.toISOString();
}

async function cleanupOldCorrections() {
	console.log("\n=== Cleanup ===");
	const { data } = await sb
		.from("inventory_transactions")
		.delete()
		.eq("location_id", LOCATION_ID)
		.eq("transaction_type", "manual_correction")
		.select("id");
	console.log(`Removed ${data?.length ?? 0} old corrections`);
}

async function seedConsistentCorrections() {
	console.log("\n=== Seeding Consistent Corrections for Verification ===");

	// Strategy: insert corrections at regular intervals with IDENTICAL usage amounts.
	// confidence = 1 - CV. If all usage amounts are identical, CV = 0, confidence = 1.
	// We add slight variation (±1%) so it's realistic but still pushes confidence > 70%.

	const { data: locIngredients } = await sb
		.from("location_ingredients")
		.select("location_ingredient_id, ingredients(zorgo_ingredients(name))")
		.eq("location_id", LOCATION_ID);

	const { data: locComponents } = await sb
		.from("location_components")
		.select("location_component_id, components(name)")
		.eq("location_id", LOCATION_ID);

	const rows: any[] = [];

	// For each item, create 8 corrections with very consistent "usage" between them.
	// Each correction sets stock to a value that implies ~500g was used since the last one.
	const correctionDays = [20, 18, 15, 12, 10, 7, 4, 2];

	for (const li of locIngredients || []) {
		const name = (li as any).ingredients?.zorgo_ingredients?.name ?? `?`;
		const refId = li.location_ingredient_id;
		let stock = 8000; // starting point

		for (let i = 0; i < correctionDays.length; i++) {
			// Consistent usage of ~500g with tiny ±5g variation
			const usage = 500 + Math.round((Math.random() - 0.5) * 10);
			stock -= usage;
			rows.push({
				location_id: LOCATION_ID, franchise_id: FRANCHISE_ID,
				reference_type: "ingredient", reference_id: refId, reference_name: name,
				transaction_type: "manual_correction",
				quantity_change: -usage, current_stock: stock,
				display_unit: "g", notes: "Inventory count",
				created_at: daysAgo(correctionDays[i], 15, 0),
			});
		}
	}

	for (const lc of locComponents || []) {
		const name = (lc as any).components?.name ?? `?`;
		const refId = lc.location_component_id;
		let stock = 5000;

		for (let i = 0; i < correctionDays.length; i++) {
			const usage = 350 + Math.round((Math.random() - 0.5) * 8);
			stock -= usage;
			rows.push({
				location_id: LOCATION_ID, franchise_id: FRANCHISE_ID,
				reference_type: "component", reference_id: refId, reference_name: name,
				transaction_type: "manual_correction",
				quantity_change: -usage, current_stock: stock,
				notes: "Inventory count",
				created_at: daysAgo(correctionDays[i], 15, 0),
			});
		}
	}

	const { error } = await sb.from("inventory_transactions").insert(rows);
	if (error) {
		console.error("Insert failed:", error.message);
		return;
	}
	console.log(`Inserted ${rows.length} consistent corrections`);
}

async function seedOrderData() {
	console.log("\n=== Seeding Order Data for Nudging ===");

	// Find any existing customer
	const { data: anyCustomer } = await sb
		.from("customers")
		.select("customer_id")
		.limit(1)
		.single();

	if (!anyCustomer) {
		console.log("No customers in database — skipping order seeding");
		return;
	}

	const customerId = anyCustomer.customer_id;

	const { data: compIngs } = await sb
		.from("component_ingredients")
		.select("component_id, components!inner(franchise_id)")
		.eq("components.franchise_id", FRANCHISE_ID);

	if (!compIngs?.length) {
		console.log("No component_ingredients found");
		return;
	}

	const componentIds = [...new Set(compIngs.map(ci => ci.component_id))];

	// Get or create dummy item
	let { data: dummyItem } = await sb
		.from("items")
		.select("item_id")
		.eq("name", "Test Menu Item")
		.maybeSingle();

	if (!dummyItem) {
		const { data: base, error: baseErr } = await sb
			.from("base_items")
			.insert({ name: "Test Menu Item", franchise_id: FRANCHISE_ID })
			.select("base_item_id")
			.single();
		if (baseErr) { console.error("base_items:", baseErr.message); return; }

		const { data: item, error: itemErr } = await sb
			.from("items")
			.insert({ name: "Test Menu Item", price: 1000, base_item_id: base.base_item_id })
			.select("item_id")
			.single();
		if (itemErr) { console.error("items:", itemErr.message); return; }
		dummyItem = item;
	}

	const itemId = dummyItem!.item_id;
	let orderCount = 0;

	for (let day = 20; day >= 0; day--) {
		const dow = new Date(daysAgo(day)).getDay();
		const ordersPerDay = dow === 0 || dow === 5 || dow === 6 ? 8 : 5;

		for (let o = 0; o < ordersPerDay; o++) {
			const hour = 11 + Math.floor(Math.random() * 10);
			const min = Math.floor(Math.random() * 60);

			const { data: order, error: oErr } = await sb
				.from("orders")
				.insert({
					customer_id: customerId,
					location_id: LOCATION_ID,
					order_type_id: 1, order_method: 1,
					time_placed: daysAgo(day, hour, min),
					subtotal: 1000, order_status: 6,
				})
				.select("order_id")
				.single();
			if (oErr) continue;

			const qty = 1 + Math.floor(Math.random() * 2);
			const { data: oi, error: oiErr } = await sb
				.from("order_items")
				.insert({ order_id: order.order_id, item_id: itemId, quantity: qty, price_at_order: 1000 })
				.select("order_item_id")
				.single();
			if (oiErr) continue;

			const shuffled = [...componentIds].sort(() => Math.random() - 0.5);
			const compsUsed = shuffled.slice(0, 2 + Math.floor(Math.random() * 2));

			await sb.from("order_item_components").insert(
				compsUsed.map(cid => ({ order_item_id: oi.order_item_id, component_id: cid, quantity_servings: qty, is_base: true })),
			);
			orderCount++;
		}
	}
	console.log(`Created ${orderCount} orders`);
}

async function runNudging() {
	console.log("\n=== Running Nudging ===");

	const { data: before } = await sb
		.from("component_ingredients")
		.select("component_id, ingredient_id, grams_per_serving, components!inner(name, franchise_id), ingredients!inner(zorgo_ingredients(name))")
		.eq("components.franchise_id", FRANCHISE_ID);

	const beforeMap = new Map<string, number>();
	console.log("\nBefore:");
	for (const ci of before || []) {
		const comp = (ci as any).components?.name;
		const ing = (ci as any).ingredients?.zorgo_ingredients?.name;
		if (!comp || !ing) continue;
		beforeMap.set(`${ci.component_id}:${ci.ingredient_id}`, ci.grams_per_serving);
		console.log(`  ${comp} → ${ing}: ${ci.grams_per_serving}g`);
	}

	const result = await runNudgingForLocation(LOCATION_ID);
	console.log(`\nResult: ${result.updated} updated, ${result.skipped} skipped`);

	if (result.updated > 0) {
		const { data: after } = await sb
			.from("component_ingredients")
			.select("component_id, ingredient_id, grams_per_serving, components!inner(name, franchise_id), ingredients!inner(zorgo_ingredients(name))")
			.eq("components.franchise_id", FRANCHISE_ID);

		console.log("\nAfter:");
		for (const ci of after || []) {
			const comp = (ci as any).components?.name;
			const ing = (ci as any).ingredients?.zorgo_ingredients?.name;
			if (!comp || !ing) continue;
			const was = beforeMap.get(`${ci.component_id}:${ci.ingredient_id}`);
			const changed = was !== undefined && was !== ci.grams_per_serving;
			console.log(`  ${comp} → ${ing}: ${ci.grams_per_serving}g${changed ? ` (was ${was}g)` : ""}`);
		}
	}
}

async function checkConfidence() {
	console.log("\n=== Confidence Scores ===");
	const confidenceMap = await computeConfidenceForLocation(LOCATION_ID);

	const { data: ings } = await sb
		.from("location_ingredients")
		.select("location_ingredient_id, ingredients(zorgo_ingredients(name))")
		.eq("location_id", LOCATION_ID);
	const { data: comps } = await sb
		.from("location_components")
		.select("location_component_id, components(name)")
		.eq("location_id", LOCATION_ID);

	const nameMap = new Map<string, string>();
	for (const f of ings || []) nameMap.set(`ingredient:${f.location_ingredient_id}`, (f as any).ingredients?.zorgo_ingredients?.name ?? "?");
	for (const c of comps || []) nameMap.set(`component:${c.location_component_id}`, (c as any).components?.name ?? "?");

	let verified = 0, unverified = 0;
	for (const [key, val] of confidenceMap) {
		const name = nameMap.get(key) ?? key;
		const pct = val.score !== null ? `${Math.round(val.score * 100)}%` : "N/A";
		if (val.verified) verified++; else unverified++;
		console.log(`  ${name}: ${pct} (${val.correctionCount} corrections) ${val.verified ? "✓ VERIFIED" : "✗ unverified"}`);
	}
	console.log(`\n  ${verified} verified, ${unverified} unverified`);
}

async function main() {
	try {
		await cleanupOldCorrections();
		await seedConsistentCorrections();
		await seedOrderData();
		await runNudging();
		await checkConfidence();
		console.log("\nDone — refresh /inventory");
	} catch (err) {
		console.error("Fatal:", err);
	}
	process.exit(0);
}

main();
