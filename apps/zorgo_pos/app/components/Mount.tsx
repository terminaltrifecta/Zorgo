import { useEffect } from "react";
import { Redirect } from "expo-router";
import { useMemo } from "react";
import {
  SessionStore,
  DeviceStore,
} from "@zorgo/native/store";
import {
  useGetOrderInQuestion,
  useGetReceiptTypeInQuestion,
} from "@zorgo/native/store/PrinterStore";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
  LocationStore,
  ReceiptStore,
} from "@zorgo/universal/store";
import { ReceiptSchema } from "@zorgo";
import { PosHiddenPrintSurfaces } from "./mount/PosHiddenPrintSurfaces";
import { usePosActivationPolling } from "./mount/usePosActivationPolling";
import { usePosFranchiseStores } from "./mount/usePosFranchiseStores";
import { usePosIncomingOrderPrinting } from "./mount/usePosIncomingOrderPrinting";
import { usePosLocationAccess } from "./mount/usePosLocationAccess";
import { usePosLocationStores } from "./mount/usePosLocationStores";
import { usePosLogging } from "./mount/usePosLogging";
import { initClientsWithNoDeps } from "./mount/usePosRuntimeBootstrap";
import { openPromoChangeModal } from "./ModalMounter";
import { useAuthGuard } from "@zorgo/native/utils/hooks/useAuthGuard";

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
  const orderInQuestion = useGetOrderInQuestion();
  const receiptTypeInQuestion = useGetReceiptTypeInQuestion();
  const receipts = ReceiptStore((state) => state.receipts);
  const activeReceiptConfig = ReceiptStore(
    (state) => state.activeReceipt.config,
  );
  const receiptConfig = useMemo(() => {
    if (receiptTypeInQuestion == null) return activeReceiptConfig;
    const row = receipts.find((r) => r.type === receiptTypeInQuestion);
    return (
      row?.config ??
      ReceiptSchema.parse({ type: receiptTypeInQuestion }).config
    );
  }, [receiptTypeInQuestion, receipts, activeReceiptConfig]);
  const timeInitialized = useGetTimeInitialized();

  // ======= hooks =======
  initClientsWithNoDeps();

  useAuthGuard();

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

  // links locationId from LocationStore to OrderStore
  usePosLocationStores(locationId);

  // effect that prints whenever a new order comes in
  // primarily orderStore -> printerStore
  usePosIncomingOrderPrinting({
    orders,
    timeInitialized,
  });


  // hidden print surfaces render the receipt, drawer report off screen
  return (
    <>
      {authBootstrapStatus !== "loading" && !user && (
        <Redirect href="/settings" />
      )}
      <PosHiddenPrintSurfaces
        orderInQuestion={orderInQuestion}
        receiptConfig={receiptConfig}
      />
    </>
  );
}

export default Mount;
