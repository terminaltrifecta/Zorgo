"use client";

import { useEffect } from "react";
import { AuthStore } from "@zorgo";
import { registerTokenProvider } from "@zorgo/universal/utils/api";

registerTokenProvider(() => AuthStore.getState().getToken());

export function StoreMounter() {
	useEffect(() => {
		AuthStore.getState().initializeAuthListener();
	}, []);

	return null;
}
