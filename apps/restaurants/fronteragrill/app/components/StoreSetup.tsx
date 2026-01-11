"use client";

import { MenuStore, LocationStore } from "@zorgo";

import React, { useEffect } from "react";

export default function StoreSetup(): React.ReactNode {
	useEffect(() => {
		MenuStore.getState().start();
		LocationStore.getState().setFranchiseId(1);
		LocationStore.getState().fetchLocations(); // gets the locations on startup
	}, []);

	return null;
}
