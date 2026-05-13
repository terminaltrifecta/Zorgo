import { useEffect } from "react";
import { View, PermissionsAndroid, Platform } from "react-native";
import { SessionStore, DeviceStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import { collectKioskHealthChecks } from "@zorgo/native/utils/kioskHealthChecks";
import MenuStore from "@zorgo/universal/store/MenuStore";

import {
  BrandingStore,
  CartStore,
  LocationStore,
  LogStore,
  ReceiptStore,
} from "@zorgo/universal/store";

export function Mount() {
  const user = SessionStore((state) => state.user) || undefined;
  const authBootstrapStatus = SessionStore(
    (state) => state.authBootstrapStatus,
  );
  const sessionId = SessionStore((state) => state.sessionId);
  const deviceStatus = DeviceStore((state) => state.status);
  const device = DeviceStore((state) => state.device) || undefined;
  const activation = DeviceStore((state) => state.activation);

  const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
  const locationId = LocationStore(
    (state) => state.selectedLocation?.location_id,
  );

  /*
	non-conditionals:
	start session store, start logStore
	*/
  useEffect(() => {
    const init = async () => {
      LocationStore.getState().setSupabaseClient(supabase);
      LogStore.getState().setSupabaseClient(supabase);
      SessionStore.setState({ timeInitialized: new Date() });
      await DeviceStore.getState().initialize("kiosk");
      if (DeviceStore.getState().status === "unverified") {
        await DeviceStore.getState().startActivation();
      }
      await SessionStore.getState().start(
        DeviceStore.getState().device ?? undefined,
      );

      try {
        const permissions = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
        ]);

        const allGranted = Object.values(permissions).every(
          (status) => status === PermissionsAndroid.RESULTS.GRANTED,
        );

        if (!allGranted) {
          console.warn("Not all Bluetooth permissions granted:", permissions);
        }
      } catch (error) {
        console.error("Permission request error:", error);
      }
    };

    void init();
  }, []);

  /*
	conditionals based on having a device object:
	set interaction metadata/signature, start heartbeat
	*/
  useEffect(() => {
    if (!device) return;
    LogStore.getState().setMetadata({
      app_version: DeviceStore.getState().appVersion,
      device_model: device.device_name || undefined,
      os: Platform.OS,
    });
  }, [device]);

  useEffect(() => {
    if (!device) return;
    LogStore.getState().setSignature({
      project_id: "kiosk",
      device_id: String(device.device_id),
      session_id: sessionId,
      ...(franchiseId != null ? { franchise_id: String(franchiseId) } : {}),
      ...(locationId != null ? { location_id: locationId } : {}),
    });
  }, [device, sessionId, franchiseId, locationId]);

  useEffect(() => {
    if (!device) return;
    const stopFlush = LogStore.getState().initialize();
    return stopFlush;
  }, [device, sessionId]);

  useEffect(() => {
    if (!device) return;
    LogStore.getState().startHeartbeat(collectKioskHealthChecks);
    return () => LogStore.getState().stopHeartbeat();
  }, [device, locationId]);

  /*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
  useEffect(() => {
    LocationStore.getState().initialize({
      device: deviceStatus === "verified" ? device : undefined,
      user: user ?? undefined,
    });
  }, [device, deviceStatus, user]);

  /*
	conditionals based on having a based on having a franchiseId:
	initialize MenuStore, OrderStore, BrandingStore, ReceiptStore
	*/
  useEffect(() => {
    if (!franchiseId) return;

    MenuStore.getState().setFranchiseId(franchiseId);
    MenuStore.getState().start({
      franchiseId,
      platform: "kiosk",
      visibilityMode: "runtime",
    });
    BrandingStore.getState().initialize();
    ReceiptStore.getState().setSupabaseClient(supabase);
    ReceiptStore.getState().initialize().catch(console.error);
  }, [franchiseId]);

  /*
	conditionals based on having a based on having a locationId:
	re-start orderstore if locationId changes to get fresh order data
	change locationId in cartStore to ensure carts are sent to the right location
	*/
  useEffect(() => {
    if (locationId) {
      CartStore.getState().setLocationId(locationId);
    }
  }, [locationId]);

  useEffect(() => {
    if (activation?.status !== "pending") {
      return;
    }

    const interval = setInterval(() => {
      void DeviceStore.getState()
        .refreshActivationStatus()
        .then((nextActivation) => {
          if (
            nextActivation?.status === "approved" ||
            nextActivation?.status === "claimed"
          ) {
            return SessionStore.getState().start(
              DeviceStore.getState().device ?? undefined,
            );
          }
          return undefined;
        })
        .catch((error) =>
          console.error("[Mount] Activation polling failed:", error),
        );
    }, 5000);

    return () => clearInterval(interval);
  }, [activation?.requestId, activation?.status]);

  if (authBootstrapStatus === "loading") {
    return <View />;
  }

  return <View />;
}

export default Mount;
