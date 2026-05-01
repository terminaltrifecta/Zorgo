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
import { supabase } from "@zorgo/native/utils/supabase";
import { LocationStore, LogStore } from "@zorgo/universal/store";
import { API_BASE_URL } from "@zorgo/universal/constants";

export function initClientsWithNoDeps() {
  useEffect(() => {
    const init = async () => {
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
      SessionStore.getState().cleanup();
    };
  }, []);
}
