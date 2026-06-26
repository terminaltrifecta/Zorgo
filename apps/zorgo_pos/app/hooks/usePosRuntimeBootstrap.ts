import { useEffect } from "react";
import DeviceInfo from "react-native-device-info";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "@zorgo/native/utils/androidBlePermissions";
import { storage } from "@zorgo/native/utils/deviceAuth";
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

      useCartStore.getState().setOnBestPromoChange((promo) => {
        openPromoChangeModal(promo);
      });

      // POS orders use method_id 3 — must be set so promo platform checks pass
      useCartStore.setState((state) => {
        state.workingOrder.method_id = 3;
      });

      SessionStore.setState({ timeInitialized: new Date() });
      await DeviceStore.getState().initialize("pos", {
        getAndroidId: () => DeviceInfo.getAndroidId(),
        getDeviceName: () => DeviceInfo.getModel(),
        authStorage: storage,
      });

      if (DeviceStore.getState().status === "activation_required") {
        void DeviceStore.getState().activate();
      }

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
