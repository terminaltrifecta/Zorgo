import { useEffect } from "react";
import { View, PermissionsAndroid } from "react-native";
import DeviceInfo from "react-native-device-info";
import { SessionStore, DeviceStore } from "@zorgo/native/store";
import { storage } from "@zorgo/native/utils/deviceAuth";
import { collectKioskHealth } from "@zorgo/native/utils/kioskHealthChecks";
import MenuStore from "@zorgo/universal/store/MenuStore";

import {
  BrandingStore,
  CartStore,
  LocationStore,
  ReceiptStore,
} from "@zorgo/universal/store";
import HealthStore from "@zorgo/universal/store/HealthStore";

export function Mount() {
  const user = SessionStore((state) => state.user) || undefined;
  const authBootstrapStatus = SessionStore(
    (state) => state.authBootstrapStatus,
  );
  const deviceStatus = DeviceStore((state) => state.status);
  const device = DeviceStore((state) => state.device) || undefined;
  const activation = DeviceStore((state) => state.activation);

  const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
  const locationId = LocationStore(
    (state) => state.selectedLocation?.location_id,
  );

  /*
	non-conditionals:
	start session store, start heartbeat
	*/
  useEffect(() => {
    const init = async () => {
      SessionStore.setState({ timeInitialized: new Date() });
      await DeviceStore.getState().initialize("kiosk", {
        getAndroidId: () => DeviceInfo.getAndroidId(),
        getDeviceName: () => DeviceInfo.getModel(),
        authStorage: storage,
      });
      await SessionStore.getState().start();
      HealthStore.getState().startHeartbeat(collectKioskHealth, 10 * 60 * 1000);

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
    return () => HealthStore.getState().stopHeartbeat();
  }, []);

  /*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
  useEffect(() => {
    LocationStore.getState().initialize({
      device: deviceStatus === "authenticated" ? device : undefined,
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
      void DeviceStore.getState().refreshActivationStatus()
        .catch((error) => console.error("[Mount] Activation polling failed:", error));
    }, 5000);

    return () => clearInterval(interval);
  }, [activation?.requestId, activation?.status]);

  if (authBootstrapStatus === "loading") {
    return <View />;
  }

  return <View />;
}

export default Mount;
