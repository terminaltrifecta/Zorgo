import { useEffect, useState } from "react";
import NetInfo, { type NetInfoState } from "@react-native-community/netinfo";
import useDeviceStore from "@zorgo/universal/store/DeviceStore";

// Live client-side connectivity for the status bar.
// wifi/internet come from NetInfo (reactive, no polling); api reuses DeviceStore,
// which already pings the backend every 5min and sets connection_error on failure.
// null = not yet checked → renders gray/unknown.
export function useConnectivity() {
	const [net, setNet] = useState<NetInfoState | null>(null);
	const status = useDeviceStore((s) => s.status);

	// addEventListener fires immediately with current state, then on every change.
	useEffect(() => NetInfo.addEventListener(setNet), []);

	return {
		checked: net !== null && status !== "loading",
		wifi: net ? net.type === "wifi" && !!net.isConnected : null,
		internet: net ? net.isInternetReachable : null,
		api: status === "loading" ? null : status !== "connection_error",
	};
}
