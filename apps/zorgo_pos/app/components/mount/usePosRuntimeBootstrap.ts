import { useEffect } from "react";
import { AppState } from "react-native";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "@zorgo/native/utils/androidBlePermissions";
import {
  SessionStore,
  PrinterStore,
  DeviceStore,
} from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import { LocationStore, LogStore } from "@zorgo/universal/store";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { openPromoChangeModal } from "../ModalMounter";
import useCartStore from "@zorgo/universal/store/CartStore";

export function initClientsWithNoDeps() {
  useEffect(() => {
    let shuttingDownPrinters = false;

    const disconnectPrinters = () => {
      if (shuttingDownPrinters) return;
      shuttingDownPrinters = true;
      void PrinterStore.getState().disconnectAllPrinters().finally(() => {
        shuttingDownPrinters = false;
      });
    };

    const appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        disconnectPrinters();
      }
    });

    const init = async () => {
      
      // set up the promo change modal listener
      useCartStore.getState().setOnBestPromoChange((promo) => {
        openPromoChangeModal(promo);
      });

      // POS orders use method_id 3 — must be set so promo platform checks pass
      useCartStore.setState((state) => {
        state.workingOrder.method_id = 3;
      });

      // These clients and session state should start before any BLE prompt.
      LocationStore.getState().setSupabaseClient(supabase);
      LogStore.getState().setSupabaseClient(supabase);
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
      PrinterStore.getState().initialize();
    };

    void init();

    return () => {
      appStateSubscription.remove();
      disconnectPrinters();
      SessionStore.getState().cleanup();
    };
  }, []);
}
