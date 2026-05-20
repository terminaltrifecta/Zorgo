import { useEffect } from "react";
import { Platform } from "react-native";
import { DeviceStore, SessionStore } from "@zorgo/native/store";
import { collectPosHeartbeatSnapshot } from "@zorgo/native/utils/posHealthChecks";
import { LocationStore, LogStore } from "@zorgo/universal/store";
import { Platforms } from "@zorgo/universal/interfaces";
const POS_HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000;

type LocationId =
  | NonNullable<
    ReturnType<typeof LocationStore.getState>["selectedLocation"]
  >["location_id"]
  | undefined;

export function usePosLogging({
  device,
  sessionId,
  franchiseId,
  locationId,
}: {
  device: ReturnType<typeof DeviceStore.getState>["device"];
  sessionId: ReturnType<typeof SessionStore.getState>["sessionId"];
  franchiseId: ReturnType<typeof LocationStore.getState>["franchiseId"];
  locationId: LocationId;
}) {
  useEffect(() => {
    if (!device) {
      return;
    }
    LogStore.getState().setMetadata({
      app_version: DeviceStore.getState().appVersion,
      device_model: device.device_name || undefined,
      os: Platform.OS,
    });
  }, [device]);

  useEffect(() => {
    if (!device) return;
    LogStore.getState().setSignature({
      project_id: Platforms.Pos,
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
    LogStore.getState().startHeartbeat(
      collectPosHeartbeatSnapshot,
      POS_HEARTBEAT_INTERVAL_MS,
    );
    return () => LogStore.getState().stopHeartbeat();
  }, [device, locationId]);
}
