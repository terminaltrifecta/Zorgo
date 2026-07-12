import { ORDER_STORE_CONSTANTS } from "@zorgo/universal";
import { mapOrderRow } from "@zorgo/universal/utils/orderUtils";
import type { Order } from "@zorgo/universal";
import { supabase } from "./clients";

export async function fetchLogo(franchiseId: number): Promise<{ blob: Blob; contentType: string } | null> {
    const paths = [
        { path: `franchises/${franchiseId}/logo.png`, contentType: "image/png" },
        { path: `franchises/${franchiseId}/logo.jpg`, contentType: "image/jpeg" },
    ];

    for (const { path, contentType } of paths) {
        const { data: blob, error } = await supabase
            .storage
            .from("branding-assets")
            .download(path);

        if (!error && blob) return { blob, contentType };
    }

    return null;
}
