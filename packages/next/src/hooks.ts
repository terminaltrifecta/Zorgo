"use client";
import { useEffect } from "react";
import { MenuStore } from "@zorgo/universal/store";
import { ensureZorgoStarted } from "./internal/boot";

// every public hook calls this so the first one mounted anywhere boots the SDK
function useZorgoBoot() {
	useEffect(() => {
		ensureZorgoStarted().catch(console.error);
	}, []);
}

// old useCart + useItemCustomization
export function useCart() {

}

// location setting and stuff
export function useLocation() {

}

// menu data, read only
export function useMenu() {
	useZorgoBoot();

	const items = MenuStore(state => state.items)
	const categories = MenuStore(state => state.categories)

	return {
		items,
		categories,
	}
}

// promotions
export function usePromotions() {

}

// customer + tracking + recommendations
export function useCustomer() {

}
