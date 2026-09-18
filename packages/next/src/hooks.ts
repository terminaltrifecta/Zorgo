import { useHydrateMenu as useHydrateMenuBase } from "@zorgo/universal/hooks/hooks";
import type { Menu } from "@zorgo/universal/utils/menuUtils";
import { seedLocalImageKeys } from "./images";

/**
 * Shadows `@zorgo/universal`'s `useHydrateMenu`: same store seeding, plus
 * capturing every `local_key` the passed-in (always prebuilt) `menu` carries,
 * so `menuImageUrl` can still resolve it once MenuStore's live refresh
 * replaces `menu.items` with images that were never stamped. See images.ts.
 */
export function useHydrateMenu(menu: Menu): void {
	seedLocalImageKeys(menu.items);
	useHydrateMenuBase(menu);
}
