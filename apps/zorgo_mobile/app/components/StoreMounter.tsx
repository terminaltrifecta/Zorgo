import { useEffect } from "react";
import { AuthStore, LocationStore } from "@zorgo";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

registerTokenProvider(() => AuthStore.getState().getToken());

export default function StoreMounter() {
	const user = AuthStore((state) => state.user);
	const franchiseStatus = AuthStore((state) => state.franchiseStatus);

	useEffect(() => {
		return AuthStore.getState().initializeAuthListener();
	}, []);

	useEffect(() => {
		if (!user || franchiseStatus !== "healthy") return;
		LocationStore.getState().initialize({ userId: user.id });
	}, [user, franchiseStatus]);

	return null;
}
