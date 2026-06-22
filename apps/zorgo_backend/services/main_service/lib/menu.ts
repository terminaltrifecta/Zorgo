import type { Menu } from "@zorgo/universal";
import { getMenu } from "@zorgo/universal/utils/menuUtils";
import { supabase } from "./clients";
import { cached } from "./cache";

const MENU_TTL = 60 * 60; // 1 hour

export function fetchMenu(franchiseId: number): Promise<Menu> {
	return cached(`menu:${franchiseId}`, MENU_TTL, () => getMenu(supabase, franchiseId));
}
