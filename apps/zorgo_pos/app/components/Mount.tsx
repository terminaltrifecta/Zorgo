import { Redirect, usePathname } from "expo-router";
import { useEffect } from "react";
import { View, ActivityIndicator } from "react-native";
import { SessionStore, DeviceStore } from "@zorgo/native/store";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import { Platforms } from "@zorgo/universal/interfaces";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
	BrandingStore,
	LocationStore,
	PromotionStore,
} from "@zorgo/universal/store";
import { PosHiddenPrintSurfaces } from "./mount/PosHiddenPrintSurfaces";
import ReceiptDebug from "./ReceiptDebug";
import { usePosFranchiseStores } from "../hooks/usePosFranchiseStores";
import { usePosIncomingOrderPrinting } from "../hooks/usePosIncomingOrderPrinting";
import { usePosLocationAccess } from "../hooks/usePosLocationAccess";
import { usePosLocationStores } from "../hooks/usePosLocationStores";
import { initClientsWithNoDeps } from "../hooks/usePosRuntimeBootstrap";
import useStartPrinters from "../hooks/useStartPrinters";
import HealthStore from "@zorgo/universal/store/HealthStore";
import { collectPosHealth } from "@zorgo/native/utils/posHealthChecks";

export function Mount() {
	// ======= zustand selectors =======
	const status = SessionStore((state) => state.status);
	const sessionId = SessionStore((state) => state.sessionId);
	const pathname = usePathname();
	const device = DeviceStore((state) => state.device);
	const deviceStatus = DeviceStore((state) => state.status);

	const franchiseId = LocationStore((state) => state.franchiseId);
	const locationId = LocationStore(
		(state) => state.selectedLocation?.location_id,
	);

	const orders = useOrderStore((state) => state.orders);

	const timeInitialized = useGetTimeInitialized();

	// ======= hooks =======
	initClientsWithNoDeps();

	useEffect(() => {
		if (!device) return;
		void useDeviceSettingsStore
			.getState()
			.initialize(device.device_id, Platforms.Pos);
		HealthStore.getState().startHeartbeat(
			collectPosHealth,
			10 * 60 * 1000, // 10 minutes
		);
		return () => {
			HealthStore.getState().stopHeartbeat();
			useDeviceSettingsStore.getState().cleanup();
		};
	}, [device]);

	// Start session once device reaches any terminal state — this clears the
	// loading overlay so the device-status screen is visible when not authenticated.
	useEffect(() => {
		if (deviceStatus !== "loading") {
			void SessionStore.getState().start();
		}
	}, [deviceStatus]);

	// start location store, and start listener in orderStore based
	// on the resolved locationId
	usePosLocationAccess({ device });

	// links franchiseId from LocationStore to MenuStore, ReceiptStore, BrandingStore
	// for branding, receipt gen, and pulling the correct menu
	usePosFranchiseStores({
		franchiseId,
		locationId,
	});

	useStartPrinters({ franchiseId });

	// links locationId from LocationStore to OrderStore
	usePosLocationStores(locationId);

	// effect that prints whenever a new order comes in
	// primarily orderStore -> printerStore
	usePosIncomingOrderPrinting({
		orders,
		timeInitialized,
	});

	useEffect(() => {
		if (!franchiseId) return;
		void BrandingStore.getState().fetchFranchiseLogoUrl(franchiseId);
	}, [franchiseId]);

	return (
		<>
			{status === "loading" && (
				<View
					style={{
						position: "absolute",
						top: 0,
						left: 0,
						right: 0,
						bottom: 0,
						justifyContent: "center",
						alignItems: "center",
						backgroundColor: "#1a1a24",
						zIndex: 9998,
					}}>
					<ActivityIndicator size="large" color="white" />
				</View>
			)}
			{deviceStatus !== "loading" &&
				deviceStatus !== "authenticated" &&
				pathname !== "/device-status" && <Redirect href="/device-status" />}
			<PosHiddenPrintSurfaces />
			<ReceiptDebug />
		</>
	);
}

export default Mount;
