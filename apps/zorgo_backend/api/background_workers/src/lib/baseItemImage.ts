import { supabase } from "./supabase";

export async function setBaseItemImagePath(
	baseItemId: number,
	imagePath: string,
): Promise<void> {
	const { error } = await supabase
		.from("base_items")
		.update({ image_path: imagePath })
		.eq("base_item_id", baseItemId);

	if (error) {
		console.error("[ITEM_IMAGE] Failed to set base item image path", {
			baseItemId,
			imagePath,
			error,
		});
		throw error;
	}

	console.log("[ITEM_IMAGE] Stored image path for base item", {
		baseItemId,
		imagePath,
	});
}
