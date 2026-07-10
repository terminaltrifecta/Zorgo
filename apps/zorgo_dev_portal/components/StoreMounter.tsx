"use client";

import { useEffect } from "react";
import { AuthStore } from "@zorgo";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

registerTokenProvider(() => AuthStore.getState().getToken());

export function StoreMounter() {
	const userId = AuthStore((s) => s.user?.id);

	useEffect(() => {
		AuthStore.getState().initializeAuthListener();
	}, []);

	useEffect(() => {
		if (!userId) return;
		void useLocationStore.getState().initialize({ userId });
	}, [userId]);

	return null;
}
