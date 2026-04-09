"use client";

import { useLayoutEffect, useRef } from "react";
import type { Category, MenuItem } from "@zorgo/universal/interfaces";
import { WebsiteCoreStore, SESSION_DATA_KEYS } from "@zorgo/universal/store";

/** DOM id for a menu row; must match scroll target in `useMenuReturnFocus`. */
export function menuItemRowElementId(baseItemId: number): string {
	return `menu-item-${baseItemId}`;
}

/**
 * Which accordion sections should start open: category for `lastMenuItemId` if set,
 * otherwise the first category that has items.
 */
export function getAccordionKeysForInitialOpen(
	menu: MenuItem[],
	categories: Category[],
): Set<string> {
	const lastViewedItemId =
		WebsiteCoreStore.getState().sessionData[SESSION_DATA_KEYS.lastMenuItemId];

	if (lastViewedItemId != null) {
		const id = Number(lastViewedItemId);
		const item = menu.find((i) => i.base_item_id === id);
		if (item) {
			return new Set([String(item.category_id)]);
		}
	}

	const firstCategoryWithItems = categories.find((c) =>
		menu.some((i) => i.category_id === c.category_id),
	);
	return firstCategoryWithItems
		? new Set([String(firstCategoryWithItems.category_id)])
		: new Set();
}

function clearLastViewedMenuItemHint(): void {
	WebsiteCoreStore.getState().mergeSessionData({
		[SESSION_DATA_KEYS.lastMenuItemId]: undefined,
	});
}

/**
 * When the user returns from `/menu/[id]`, `sessionData` may contain
 * `lastMenuItemId`. After the accordion paints, scroll that row into view and
 * clear the hint. Deferred `clear` + a one-shot ref keep behavior correct under
 * React Strict Mode; double `requestAnimationFrame` waits for accordion layout.
 */
export function useMenuReturnFocus(menu: MenuItem[]): void {
	const hasAlreadyHandledReturnFocus = useRef(false);

	useLayoutEffect(() => {
		const lastViewedItemId =
			WebsiteCoreStore.getState().sessionData[SESSION_DATA_KEYS.lastMenuItemId];
		if (lastViewedItemId == null) return;
		if (hasAlreadyHandledReturnFocus.current) return;
		if (menu.length === 0) return;

		const itemId = Number(lastViewedItemId);
		const row = document.getElementById(menuItemRowElementId(itemId));

		const markDoneAndClearHintSoon = () => {
			hasAlreadyHandledReturnFocus.current = true;
			setTimeout(() => clearLastViewedMenuItemHint(), 0);
		};

		if (!row) {
			markDoneAndClearHintSoon();
			return;
		}

		hasAlreadyHandledReturnFocus.current = true;
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				row.scrollIntoView({ block: "nearest", behavior: "auto" });
				setTimeout(() => clearLastViewedMenuItemHint(), 0);
			});
		});
	}, [menu]);
}
