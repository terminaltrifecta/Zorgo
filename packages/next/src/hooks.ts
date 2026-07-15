"use client";
import { useEffect, useMemo } from "react";
import { CartStore, LocationStore, MenuStore } from "@zorgo/universal/store";
import { ensureZorgoStarted } from "./internal/boot";

// every public hook calls this so the first one mounted anywhere boots the SDK
function useZorgoBoot() {
	useEffect(() => {
		ensureZorgoStarted().catch(console.error);
	}, []);
}

// old useCart + useItemCustomization
export function useCart() {
	useZorgoBoot();

	const cart = CartStore(state => state.workingOrder)



	const itemCount = useMemo(
		() =>
			cart.items.reduce((sum, item) => sum + item.quantity, 0),
		[cart.items]
	);
	const isEmpty = useMemo(
		() => cart.items.length === 0,
		[cart.items]
	);
	const items = useMemo(
		() => cart.items,
		[cart.items]
	);



}

// location setting and stuff
export function useLocation() {
	useZorgoBoot();

	const availableLocations = LocationStore(state => state.locations)
	const currentLocation = LocationStore(state => state.selectedLocation)
	const setLocation = LocationStore(state => state.setSelectedLocation)

	return {
		availableLocations,
		currentLocation,
		setLocation,
	}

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
	useZorgoBoot();

}

// customer + tracking + recommendations
export function useCustomer() {
	useZorgoBoot();

}
