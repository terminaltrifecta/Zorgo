import express from "express";
import { supabase } from "../../lib/clients";
import { enqueueServingSizeInit } from "../inventory/producer";

const router = express.Router();

async function getCurrentStock(referenceType: string, referenceId: number): Promise<number> {
	if (referenceType === "ingredient") {
		const { data } = await supabase
			.from("location_ingredients")
			.select("current_quantity")
			.eq("location_ingredient_id", referenceId)
			.single();
		return data?.current_quantity ?? 0;
	} else if (referenceType === "component") {
		const { data } = await supabase
			.from("location_components")
			.select("current_quantity_grams")
			.eq("location_component_id", referenceId)
			.single();
		return data?.current_quantity_grams ?? 0;
	}
	return 0;
}

async function updateSourceStock(referenceType: string, referenceId: number, newStock: number) {
	if (referenceType === "ingredient") {
		await supabase
			.from("location_ingredients")
			.update({ current_quantity: newStock })
			.eq("location_ingredient_id", referenceId);
	} else if (referenceType === "component") {
		await supabase
			.from("location_components")
			.update({ current_quantity_grams: newStock })
			.eq("location_component_id", referenceId);
	}
}

// ==========================================================================
// POST /inventory/transaction
// ==========================================================================
// Writes any inventory transaction: restock, waste, batch_prep, order_deduction,
// or manual_correction.
//
// For most types, send quantityChange (delta).
// For manual_correction, send newStockLevel (absolute) instead.
// ==========================================================================

router.post("/transaction", async (req: any, res: any) => {
	try {
		const {
			locationId,
			franchiseId,
			referenceType,
			referenceId,
			referenceName,
			transactionType,
			quantityChange,
			newStockLevel,
			displayUnit,
			orderId,
			notes,
		} = req.body;

		if (!locationId || !franchiseId || !referenceType || !referenceId || !referenceName || !transactionType) {
			return res.status(400).json({ error: "Missing required fields" });
		}

		const isCorrection = transactionType === "manual_correction";

		if (isCorrection && newStockLevel === undefined) {
			return res.status(400).json({ error: "manual_correction requires newStockLevel" });
		}
		if (!isCorrection && quantityChange === undefined) {
			return res.status(400).json({ error: "quantityChange is required" });
		}

		const currentStock = await getCurrentStock(referenceType, referenceId);

		const finalStock = isCorrection ? newStockLevel : currentStock + quantityChange;
		const finalDelta = isCorrection ? newStockLevel - currentStock : quantityChange;

		const { error: txError } = await supabase
			.from("inventory_transactions")
			.insert({
				location_id: locationId,
				franchise_id: franchiseId,
				reference_type: referenceType,
				reference_id: referenceId,
				reference_name: referenceName,
				transaction_type: transactionType,
				quantity_change: finalDelta,
				current_stock: finalStock,
				display_unit: displayUnit || null,
				order_id: orderId || null,
				notes: notes || (isCorrection ? `Corrected from ${currentStock} to ${newStockLevel}` : null),
			});

		if (txError) {
			console.error("[INVENTORY] Transaction insert error:", txError);
			return res.status(500).json({ error: "Failed to write transaction" });
		}

		await updateSourceStock(referenceType, referenceId, finalStock);

		return res.json({ currentStock: finalStock });
	} catch (err) {
		console.error("[INVENTORY] Transaction error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

// ==========================================================================
// GET /inventory/stock/:locationId
// ==========================================================================
// Returns current stock for all ingredients and components at a location.
// ==========================================================================

router.get("/stock/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);

		const [ingredientRes, componentRes] = await Promise.all([
			supabase
				.from("location_ingredients")
				.select("*, ingredients(id, zorgo_ingredient_id, zorgo_ingredients(name))")
				.eq("location_id", locationId),
			supabase
				.from("location_components")
				.select("*, components(id, name, prep_ahead)")
				.eq("location_id", locationId),
		]);

		return res.json({
			ingredients: ingredientRes.data || [],
			components: componentRes.data || [],
		});
	} catch (err) {
		console.error("[INVENTORY] Stock fetch error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

// ==========================================================================
// GET /inventory/transactions/:locationId
// ==========================================================================
// Returns transaction history. Supports query params:
//   ?referenceType=ingredient|component
//   ?referenceId=123
//   ?limit=50 (default 50)
// ==========================================================================

router.get("/transactions/:locationId", async (req: any, res: any) => {
	try {
		const locationId = parseInt(req.params.locationId);
		const referenceType = req.query.referenceType;
		const referenceId = req.query.referenceId
			? parseInt(req.query.referenceId)
			: undefined;
		const limit = req.query.limit ? parseInt(req.query.limit) : 50;

		let query = supabase
			.from("inventory_transactions")
			.select("*")
			.eq("location_id", locationId)
			.order("created_at", { ascending: false })
			.limit(limit);

		if (referenceType) {
			query = query.eq("reference_type", referenceType);
		}
		if (referenceId) {
			query = query.eq("reference_id", referenceId);
		}

		const { data, error } = await query;

		if (error) {
			console.error("[INVENTORY] Transaction history error:", error);
			return res.status(500).json({ error: "Failed to fetch transactions" });
		}

		return res.json({ transactions: data });
	} catch (err) {
		console.error("[INVENTORY] Transaction history error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

// ==========================================================================
// POST /inventory/component-ingredients
// ==========================================================================
// Saves component-ingredient mappings. If gramsPerServing is missing for any
// ingredient, enqueues a PgBoss job so the LLM fills it in.
//
// Body: {
//   franchiseId: number,
//   componentId: number,
//   componentName: string,
//   ingredients: [{ ingredientId: number, name: string, gramsPerServing?: number }]
// }
// ==========================================================================

router.post("/component-ingredients", async (req: any, res: any) => {
	try {
		const { franchiseId, componentId, componentName, ingredients } = req.body;

		if (franchiseId == null || componentId == null || !componentName || !ingredients?.length) {
			return res.status(400).json({ error: "Missing required fields" });
		}

		// Insert or update component_ingredients rows
		for (const ing of ingredients) {
			const { data: existing } = await supabase
				.from("component_ingredients")
				.select("id")
				.eq("component_id", componentId)
				.eq("ingredient_id", ing.ingredientId)
				.maybeSingle();

			if (existing) {
				if (ing.gramsPerServing) {
					const { error } = await supabase
						.from("component_ingredients")
						.update({ grams_per_serving: ing.gramsPerServing })
						.eq("id", existing.id);
					if (error) {
						console.error(`[INVENTORY] Failed to update component_ingredient (${componentId}, ${ing.ingredientId}):`, error);
					}
				}
			} else {
				const { error } = await supabase
					.from("component_ingredients")
					.insert({
						component_id: componentId,
						ingredient_id: ing.ingredientId,
						grams_per_serving: ing.gramsPerServing ?? 0,
					});
				if (error) {
					console.error(`[INVENTORY] Failed to insert component_ingredient (${componentId}, ${ing.ingredientId}):`, error);
				}
			}
		}

		// If any ingredient is missing gram estimates, enqueue AI coldstart
		const needsEstimate = ingredients.filter(
			(i: any) => !i.gramsPerServing || i.gramsPerServing === 0,
		);

		if (needsEstimate.length > 0) {
			await enqueueServingSizeInit({
				franchiseId,
				componentId,
				componentName,
				ingredients: needsEstimate.map((i: any) => ({
					ingredientId: i.ingredientId,
					name: i.name,
				})),
			});
		}

		return res.json({
			saved: ingredients.length,
			pendingAiEstimate: needsEstimate.length,
		});
	} catch (err) {
		console.error("[INVENTORY] Component-ingredients error:", err);
		return res.status(500).json({ error: "Internal server error" });
	}
});

export default router;
