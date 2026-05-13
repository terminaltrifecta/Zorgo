import { useEffect } from "react";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "@zorgo/native/utils/androidBlePermissions";
import {
  SessionStore,
  PrinterStore,
  DeviceStore,
} from "@zorgo/native/store";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { openPromoChangeModal } from "../ModalMounter";
import useCartStore from "@zorgo/universal/store/CartStore";

export function initClientsWithNoDeps() {
  useEffect(() => {
    const init = async () => {
      if (__DEV__) {
        const { supabase: universalClient } = require("@zorgo/universal/utils/supabase");
        const { supabase: nativeClient } = require("@zorgo/native/utils/supabase");
        if (universalClient !== nativeClient) {
          throw new Error(
            "[Zorgo] Two Supabase clients detected on RN — supabase.native.ts shim is not resolving. Auth will desync.",
          );
        }
      }

      // set up the promo change modal listener
      useCartStore.getState().setOnBestPromoChange((promo) => {
        openPromoChangeModal(promo);
      });

      // POS orders use method_id 3 — must be set so promo platform checks pass
      useCartStore.setState((state) => {
        state.workingOrder.method_id = 3;
      });

      // These clients and session state should start before any BLE prompt.
      SessionStore.setState({ timeInitialized: new Date() });
      await DeviceStore.getState().initialize("pos");
      if (DeviceStore.getState().status === "unverified") {
        await DeviceStore.getState().startActivation();
      }
      await SessionStore.getState().start(
        DeviceStore.getState().device ?? undefined,
      );

      console.log("API_BASE_URL", API_BASE_URL);

      try {
        const allGranted = await ensureAndroidBlePermissions();
        if (!allGranted) {
          console.warn("Not all Android Bluetooth permissions granted");
        } else {
          await ensureAndroidLocationServicesEnabled();
        }
      } catch (error) {
        console.error("Permission request error:", error);
      }
      PrinterStore.getState().initializeStarManager();
    };

    void init();

    return () => {
      SessionStore.getState().cleanup();
    };
  }, []);
}
