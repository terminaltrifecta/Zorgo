import type { Menu } from "@zorgo/universal";
import { Platforms } from "@zorgo/universal/interfaces";
import { getMenu, getMenuExclusions } from "@zorgo/universal/utils/menuUtils";
import { supabase } from "./clients";
import { cached } from "./cache";

const MENU_TTL = 60 * 60; // 1 hour

/**
 * The menu as a given platform actually sees it — visibility exclusions applied,
 * matching MenuStore.refreshLocalMenu. Prebuilt sites bake this into menu.ts, so
 * any drift here shows up as hidden items flashing on the storefront before the
 * client's own filtered fetch lands.
 *
 * ponytail: exclusions are evaluated at fetch time and cached for MENU_TTL, so a
 * time-windowed visibility rule can be up to an hour stale. Drop the TTL or key it
 * by hour if a franchise leans on narrow time windows.
 */
export function fetchMenu(
	franchiseId: number,
	platform: Platforms = Platforms.Website,
): Promise<Menu> {
	return cached(`menu:${franchiseId}:${platform}`, MENU_TTL, async () =>
		getMenu(
			supabase,
			franchiseId,
			await getMenuExclusions(supabase, franchiseId, 0, platform),
		),
	);
}
