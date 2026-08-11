import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import { BaseItemImage, MenuItem } from "@zorgo/universal/interfaces";
import { menuImageUrl } from "@zorgo/universal/utils/menuUtils";
import { Metadata } from "next";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Generates SEO metadata for a menu item.
 * Encapsulates the Supabase fetch and formatting to keep app-level code minimal.
 */
export async function generateItemMetadata(id: string | number, restaurantName: string): Promise<Metadata> {
    const baseItemId = typeof id === 'string' ? parseInt(id) : id;

    const { data: item } = await supabase
        .from("base_items")
        .select("name, description, base_item_images(*)")
        .eq("base_item_id", baseItemId)
        .single();

    if (!item) return { title: "Item Not Found" };

    return buildMetadata(item.name, restaurantName, menuImageUrl(sortImages(item.base_item_images)[0], true));
}

/**
 * Synchronous formatting helper (if the item is already available).
 */
export function itemMetadata(item: MenuItem | undefined, restaurantName: string): Metadata {
    if (!item) return { title: "Item Not Found" };

    return buildMetadata(item.name, restaurantName, menuImageUrl(item.images?.[0], true));
}

function sortImages(images: BaseItemImage[] | null | undefined): BaseItemImage[] {
    return [...(images ?? [])].sort(
        (a, b) => (a.sort_index ?? 0) - (b.sort_index ?? 0) || a.image_id - b.image_id,
    );
}

function buildMetadata(itemName: string, restaurantName: string, imageUrl: string | null): Metadata {
    return {
        title: `${itemName} | ${restaurantName}`,
        description: `Customize and order ${itemName} online from ${restaurantName}.`,
        openGraph: imageUrl ? {
            images: [imageUrl],
        } : undefined,
    };
}
