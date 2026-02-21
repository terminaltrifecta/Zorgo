"use client";

import { useEffect } from "react";
import {
	AuthStore,
	ComponentIngredientStore,
	LocationStore,
	MenuStore,
	ReceiptStore,
} from "@zorgo";

export function StoreMounter() {
	const franchiseId = LocationStore((state) => state.franchiseId);
	const user = AuthStore((state) => state.user);

	// first, start the auth listener
	useEffect(() => {
		AuthStore.getState().initializeAuthListener();
	}, []);

	// if somebody is signed in, get their locations and franchises
	useEffect(() => {
		if (user) {
			LocationStore.getState().initialize({user});
		}
	}, [user]);

	// if a franchise is selected, start all the specific stores
	useEffect(() => {
		if (!franchiseId) return;
		MenuStore.getState().setFranchiseId(franchiseId);
		ComponentIngredientStore.getState().start();
		ReceiptStore.getState().initialize();
	}, [franchiseId]);

	return null;
}
