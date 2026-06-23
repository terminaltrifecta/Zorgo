import { useEffect } from "react";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "@zorgo/native/utils/androidBlePermissions";
import {
  SessionStore,
  DeviceStore,
} from "@zorgo/native/store";
import { registerTokenProvider } from "@zorgo/universal/utils/api";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { openPromoChangeModal } from "../components/ModalMounter";
import useCartStore from "@zorgo/universal/store/CartStore";

export function initClientsWithNoDeps() {
  useEffect(() => {
    const init = async () => {
      registerTokenProvider(() => DeviceStore.getState().getToken());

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
        await DeviceStore.getState().activate();
      }
      await SessionStore.getState().start();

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
    };

    void init();
  }, []);
}
