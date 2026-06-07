import { Redirect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { View, ActivityIndicator } from "react-native";
import {
  SessionStore,
  DeviceStore,
} from "@zorgo/native/store";
import useDeviceSettingsStore from "@zorgo/universal/store/DeviceSettingsStore";
import { Platforms } from "@zorgo/universal/interfaces";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
  BrandingStore,
  LocationStore,
  PromotionStore,
} from "@zorgo/universal/store";
import { Order, ReceiptStyle, testOrder } from "@zorgo";
import { PosHiddenPrintSurfaces } from "./mount/PosHiddenPrintSurfaces";
import { usePosActivationPolling } from "../hooks/usePosActivationPolling";
import { usePosFranchiseStores } from "../hooks/usePosFranchiseStores";
import { usePosIncomingOrderPrinting } from "../hooks/usePosIncomingOrderPrinting";
import { usePosLocationAccess } from "../hooks/usePosLocationAccess";
import { usePosLocationStores } from "../hooks/usePosLocationStores";
import { usePosLogging } from "../hooks/usePosLogging";
import { initClientsWithNoDeps } from "../hooks/usePosRuntimeBootstrap";
import ReceiptDebug from "./ReceiptDebug";
import useStartPrinters from "../hooks/useStartPrinters";
import { openNewOrderModal } from "./ModalMounter";


export function Mount() {

  // ======= zustand selectors =======
  const user = SessionStore((state) => state.user);
  const authBootstrapStatus = SessionStore(
    (state) => state.authBootstrapStatus,
  );
  const sessionId = SessionStore((state) => state.sessionId);
  const device = DeviceStore((state) => state.device);
  const activation = DeviceStore((state) => state.activation);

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
    void useDeviceSettingsStore.getState().initialize(device.device_id, Platforms.Pos);
    return () => useDeviceSettingsStore.getState().cleanup();
  }, [device?.device_id]);

  // checking if the device has been activated; should save afterward
  usePosActivationPolling(activation);




  // start logging for the app
  usePosLogging({
    device,
    sessionId,
    franchiseId,
    locationId,
  });

  // start location store, and start listener in orderStore based
  // on the resolved locationId
  usePosLocationAccess({
    user,
    device,
  });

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


  // hidden print surfaces render the receipt, drawer report off screen
  return (
    <>
      {authBootstrapStatus === "loading" && (
        <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, justifyContent: "center", alignItems: "center", backgroundColor: "#1a1a24", zIndex: 9998 }}>
          <ActivityIndicator size="large" color="white" />
        </View>
      )}
      {authBootstrapStatus !== "loading" && !user && (
        <Redirect href="/settings" />
      )}
      <PosHiddenPrintSurfaces />

    </>
  );
}

export default Mount;