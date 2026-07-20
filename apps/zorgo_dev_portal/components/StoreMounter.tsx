"use client";

import { useEffect } from "react";
import { AuthStore, SalesStore } from "@zorgo";
import { useLocationStore } from "@zorgo/universal/store/LocationStore";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import useAgentAlertStore from "@zorgo/universal/store/AgentAlertStore";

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

	useEffect(() => {
        if (!userId) return;

        useAgentAlertStore.getState().fetchAlerts(0, undefined, "dev_portal");
        useAgentAlertStore.getState().subscribeUser(userId);
        SalesStore.getState().subscribeUser(userId);

        return () => {
            useAgentAlertStore.getState().unsubscribe();
            SalesStore.getState().unsubscribe();
        };
    }, [userId]);

	return null;
}
