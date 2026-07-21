import { supabase } from "./supabase";

export interface MenuSlugParam {
	slug: string;
}

export interface BaseMenuSlugRecord {
	baseItemId: number;
	name: string;
	slug: string;
	description: string | null;
	imagePath: string | null;
}

function requireApiKey(apiKey?: string): string {
	const resolvedApiKey = apiKey ?? process.env.ZORGO_API_KEY;
	if (!resolvedApiKey) {
		throw new Error("ZORGO_API_KEY is not set");
	}
	return resolvedApiKey;
}

export function menuItemNameToSlug(name: string): string {
	return name
		.toLowerCase()
		.replace(/[^a-z0-9\s-]/g, "")
		.replace(/\s+/g, "-")
		.trim();
}

/** Builds the `/menu/[slug]` route segment for an item, e.g. "chicken-burrito-42". */
export function menuItemSlug(name: string, baseItemId: number): string {
	return `${menuItemNameToSlug(name)}-${baseItemId}`;
}

/** Parses the trailing numeric base_item_id off a `menuItemSlug` result. */
export function baseItemIdFromSlug(slug: string): number {
	const match = slug.match(/-(\d+)$/);
	if (!match) {
		throw new Error(`No base_item_id found in slug: ${slug}`);
	}
	return Number(match[1]);
}

export function buildSlugParam(name: string): MenuSlugParam {
	return { slug: menuItemNameToSlug(name) };
}

export function buildSlugParamsFromNames(names: string[]): MenuSlugParam[] {
	return names.map(buildSlugParam);
}

function assertUniqueSlugs(items: Array<{ name: string; slug: string }>): void {
	const duplicates = new Map<string, string[]>();

	for (const item of items) {
		const matches = duplicates.get(item.slug) ?? [];
		matches.push(item.name);
		duplicates.set(item.slug, matches);
	}

	const conflicts = Array.from(duplicates.entries()).filter(
		([, names]) => names.length > 1,
	);
	if (conflicts.length === 0) return;

	const message = conflicts
		.map(([slug, names]) => `"${slug}" => ${names.join(", ")}`)
		.join("; ");
	throw new Error(`Duplicate menu slugs detected: ${message}`);
}

async function getFranchiseIdFromApiKey(apiKey?: string): Promise<number> {
	const keyValue = requireApiKey(apiKey);
	const { data, error } = await supabase
		.from("api_keys")
		.select("franchise_id")
		.eq("key_value", keyValue)
		.eq("is_active", true)
		.single();

	if (error || !data?.franchise_id) {
		throw new Error("Trouble finding franchise for API key");
	}

	return data.franchise_id;
}

export async function getBaseMenuSlugRecordsByApiKey(
	apiKey?: string,
	options: { assertUniqueSlugs?: boolean } = {},
): Promise<BaseMenuSlugRecord[]> {
	const { assertUniqueSlugs: shouldAssertUniqueSlugs = true } = options;
	const franchiseId = await getFranchiseIdFromApiKey(apiKey);
	const { data, error } = await supabase
		.from("base_items")
		.select("base_item_id, name, description, image_path")
		.eq("franchise_id", franchiseId)
		.order("base_item_id", { ascending: true });

	if (error || !data) {
		throw new Error("Trouble loading base menu items for franchise");
	}

	const records = data
		.filter((item) => typeof item.name === "string" && item.name.length > 0)
		.map((item) => ({
			baseItemId: item.base_item_id,
			name: item.name,
			slug: menuItemNameToSlug(item.name),
			description: item.description ?? null,
			imagePath: item.image_path ?? null,
		}));

	if (shouldAssertUniqueSlugs) {
		assertUniqueSlugs(records);
	}
	return records;
}

export async function getBaseMenuSlugParamsByApiKey(
	apiKey?: string,
): Promise<MenuSlugParam[]> {
	const records = await getBaseMenuSlugRecordsByApiKey(apiKey);
	return records.map(({ slug }) => ({ slug }));
}

export async function getBaseMenuSlugRecordBySlug(
	slug: string,
	apiKey?: string,
): Promise<BaseMenuSlugRecord | null> {
	const records = await getBaseMenuSlugRecordsByApiKey(apiKey);
	return records.find((record) => record.slug === slug) ?? null;
}
