"use client";

import { useEffect } from "react";
import { AuthStore, ComponentIngredientStore, LocationStore, MenuStore } from "@zorgo";

export function StoreMounter() {
	const franchiseId = AuthStore((state) => state.franchiseId);

	useEffect(() => {
		if (!franchiseId) return;
    MenuStore.getState().setFranchiseId(franchiseId);
    ComponentIngredientStore.getState().start();
    LocationStore.getState().initialize(franchiseId);
	}, [franchiseId]);

	useEffect(() => {
		AuthStore.getState().initializeAuthListener();
	}, []);

	return null;
}
