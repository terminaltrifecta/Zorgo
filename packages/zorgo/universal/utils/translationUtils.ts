import type { SupabaseClient } from "@supabase/supabase-js";
import type { Order } from "../interfaces";
import { getFranchiseFeatureConfig } from "../franchiseFeatureConfigs";

/** Bulk lookup into the generic `translations` table for one field/locale across many rows. */
export async function getTranslationsMap(
	client: SupabaseClient,
	tableName: string,
	rowIds: number[],
	fieldName: string,
	locale: string,
): Promise<Map<number, string>> {
	if (rowIds.length === 0) return new Map();

	const { data, error } = await client
		.from("translations")
		.select("row_id, value")
		.eq("table_name", tableName)
		.eq("field_name", fieldName)
		.eq("locale", locale)
		.in("row_id", [...new Set(rowIds)]);
	if (error) throw error;

	return new Map((data ?? []).map((row: any) => [row.row_id as number, row.value as string]));
}

/**
 * Attaches `item.name_translations` to every order's items, for whichever non-English
 * languages that order's franchise has turned on via the "receipts" feature config
 * (PROJ-13). Mutates and returns `orders` — a no-op array when no franchise in the
 * batch has receipt languages configured, so this is nearly free for every franchise
 * that hasn't opted in.
 *
 * One locations lookup + one config lookup per distinct location in the batch, then
 * one translations query per distinct locale — not per order or per item.
 */
export async function attachOrderTranslations(
	client: SupabaseClient,
	orders: Order[],
): Promise<Order[]> {
	if (orders.length === 0) return orders;

	const locationIds = [...new Set(orders.map((o) => o.location_id))];
	const { data: locationRows, error: locationError } = await client
		.from("locations")
		.select("location_id, franchise_id")
		.in("location_id", locationIds);
	if (locationError) throw locationError;

	const franchiseByLocation = new Map<number, number>(
		(locationRows ?? []).map((r: any) => [r.location_id, r.franchise_id]),
	);
	const franchiseIds = [...new Set(franchiseByLocation.values())];

	const languagesByFranchise = new Map<number, string[]>();
	await Promise.all(
		franchiseIds.map(async (franchiseId) => {
			const config = await getFranchiseFeatureConfig(franchiseId, "receipts", client);
			const languages = (config?.languages ?? []).filter((l) => l !== "en");
			if (languages.length > 0) languagesByFranchise.set(franchiseId, languages);
		}),
	);
	if (languagesByFranchise.size === 0) return orders;

	const baseItemIds = [...new Set(orders.flatMap((o) => o.items.map((i) => i.base_item_id)))];
	const locales = [...new Set([...languagesByFranchise.values()].flat())];

	const translationsByLocale = new Map(
		await Promise.all(
			locales.map(
				async (locale) =>
					[locale, await getTranslationsMap(client, "base_items", baseItemIds, "name", locale)] as const,
			),
		),
	);

	for (const order of orders) {
		const franchiseId = franchiseByLocation.get(order.location_id);
		const languages = franchiseId != null ? languagesByFranchise.get(franchiseId) : undefined;
		if (!languages) continue;

		for (const item of order.items) {
			const translations: Record<string, string> = {};
			for (const locale of languages) {
				const value = translationsByLocale.get(locale)?.get(item.base_item_id);
				if (value) translations[locale] = value;
			}
			if (Object.keys(translations).length > 0) item.name_translations = translations;
		}
	}

	return orders;
}
