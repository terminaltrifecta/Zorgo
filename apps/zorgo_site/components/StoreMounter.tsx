"use client";

import { useEffect } from "react";
import {
	AuthStore,
	BrandingStore,
	InventoryStore,
	LocationStore,
	MenuStore,
	OnboardingStore,
	ReceiptStore,
	AgentAlertStore,
	AgentSkillConfigStore,
	PromotionStore,
} from "@zorgo";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

registerTokenProvider(() => AuthStore.getState().getToken());

export function StoreMounter() {
	const franchiseId = LocationStore((state) => state.franchiseId);
	const user = AuthStore((state) => state.user);
	const franchiseStatus = AuthStore((state) => state.franchiseStatus);

	// first, start the auth listener
	useEffect(() => {
		AuthStore.getState().initializeAuthListener();
	}, []);

	// when user exists, branch on franchise status
	useEffect(() => {
		if (!user) return;

		if (franchiseStatus === "healthy") {
			LocationStore.getState().initialize({ userId: user?.id });
		} else if (franchiseStatus !== "guest") {
			OnboardingStore.getState().initialize();
		}
	}, [user, franchiseStatus]);

	// if a franchise is selected and user is healthy, start all the specific stores
	useEffect(() => {
		if (!franchiseId || franchiseStatus !== "healthy") return;
		MenuStore.getState().setFranchiseId(franchiseId);
		InventoryStore.getState().loadComponents();
		ReceiptStore.getState().initialize();
		BrandingStore.getState().initialize();
		PromotionStore.getState().getPromotions(franchiseId);

		// Initialize Agent Alerts (filtering for tech channel)
		AgentSkillConfigStore.getState().initialize(franchiseId);
		AgentAlertStore.getState().fetchAlerts(franchiseId, undefined, "tech");
		AgentAlertStore.getState().subscribe(franchiseId, undefined, "tech");

		return () => {
			AgentAlertStore.getState().unsubscribe();
		};
		
	}, [franchiseId, franchiseStatus]);

	return null;
}
