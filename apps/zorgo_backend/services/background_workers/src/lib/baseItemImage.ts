import { supabase } from "./supabase";

export interface SetBaseItemImageOptions {
	baseItemId: number;
	processedPath: string;
	rawPath?: string;
	/** The row to write. Without it the item's first image is updated, which is
	 *  only correct while an item has exactly one. */
	imageId?: number;
}

export async function setBaseItemImagePath({
	baseItemId,
	processedPath,
	rawPath,
	imageId,
}: SetBaseItemImageOptions): Promise<void> {
	const targetImageId = imageId ?? (await firstImageId(baseItemId));

	const { error } = targetImageId
		? await supabase
				.from("base_item_images")
				.update({
					processed_path: processedPath,
					...(rawPath ? { raw_path: rawPath } : {}),
				})
				.eq("image_id", targetImageId)
		: await supabase.from("base_item_images").insert({
				base_item_id: baseItemId,
				alias: await getBaseItemName(baseItemId),
				processed_path: processedPath,
				raw_path: rawPath ?? null,
			});

	if (error) {
		console.error("[ITEM_IMAGE] Failed to set base item image path", {
			baseItemId,
			imageId: targetImageId,
			processedPath,
			error,
		});
		throw error;
	}

	console.log("[ITEM_IMAGE] Stored image path for base item", {
		baseItemId,
		imageId: targetImageId,
		processedPath,
	});
}

async function firstImageId(baseItemId: number): Promise<number | undefined> {
	const { data } = await supabase
		.from("base_item_images")
		.select("image_id")
		.eq("base_item_id", baseItemId)
		.order("sort_index", { ascending: true })
		.order("image_id", { ascending: true })
		.limit(1)
		.maybeSingle();
	return data?.image_id;
}

async function getBaseItemName(baseItemId: number): Promise<string> {
	const { data } = await supabase
		.from("base_items")
		.select("name")
		.eq("base_item_id", baseItemId)
		.single();
	return data?.name ?? `Item ${baseItemId}`;
}
