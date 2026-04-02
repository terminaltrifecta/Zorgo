import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@zorgo/universal/constants";
import { MenuItem } from "@zorgo/universal/interfaces";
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
        .select("name, description, image_path")
        .eq("base_item_id", baseItemId)
        .single();

    if (!item) return { title: "Item Not Found" };

    const imageUrl = item.image_path 
        ? `${SUPABASE_URL}/storage/v1/object/public/${item.image_path}`
        : null;

    return {
        title: `${item.name} | ${restaurantName}`,
        description: `Customize and order ${item.name} online from ${restaurantName}.`,
        openGraph: imageUrl ? {
            images: [imageUrl],
        } : undefined,
    };
}

/**
 * Synchronous formatting helper (if the item is already available).
 */
export function itemMetadata(item: MenuItem | undefined, restaurantName: string, supabaseUrl: string = SUPABASE_URL): Metadata {
    if (!item) return { title: "Item Not Found" };

    const imageUrl = item.image_path 
        ? `${supabaseUrl}/storage/v1/object/public/${item.image_path}`
        : null;

    return {
        title: `${item.name} | ${restaurantName}`,
        description: `Customize and order ${item.name} online from ${restaurantName}.`,
        openGraph: imageUrl ? {
            images: [imageUrl],
        } : undefined,
    };
}
