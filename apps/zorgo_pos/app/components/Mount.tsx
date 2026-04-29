import { useEffect, useRef } from "react";
import { View, Text, Platform } from "react-native";
import { RealtimeChannel } from "@supabase/supabase-js";
import {
  ensureAndroidBlePermissions,
  ensureAndroidLocationServicesEnabled,
} from "@zorgo/native/utils/androidBlePermissions";
import {
  SessionStore,
  OrderStore,
  PrinterStore,
  DeviceStore,
  CashStore,
  runReaderConnectivityDiagnostic,
} from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import {
  buildPosSignal,
  collectPosHeartbeatSnapshot,
} from "@zorgo/native/utils/posHealthChecks";
import MenuStore from "@zorgo/universal/store/MenuStore";
import type { Order } from "@zorgo/universal/interfaces";
import Receipt from "@zorgo/native/components/Receipt";
import DrawerReport from "@zorgo/native/components/DrawerReport";
import {
  useGetOrderInQuestion,
  addToPrintQueue,
} from "@zorgo/native/store/PrinterStore";
import { useGetTimeInitialized } from "@zorgo/native/store/SessionStore";
import useOrderStore from "@zorgo/universal/store/OrderStore";
import {
  AgentAlertStore,
  BrandingStore,
  CartStore,
  LocationStore,
  LogStore,
  ReceiptStore,
} from "@zorgo/universal/store";
import { Audio } from "expo-av";
import { Redirect } from "expo-router";
import { API_BASE_URL } from "@zorgo/universal/constants";
import { getAuthHeaders } from "@zorgo/universal/utils/misc";
import type { DiagnosticCommandType } from "@zorgo/universal/diagnosticSchemas";

const POS_HEARTBEAT_INTERVAL_MS = 10 * 60 * 1000;
const DIAGNOSTIC_POLL_INTERVAL_MS = 5000;

type ClaimedDiagnosticCommand = {
  command_id: string;
  diagnostic_run_id: string;
  device_id: number;
  command_type: DiagnosticCommandType;
  payload?: {
    orderId?: number;
    orderTag?: string;
    orderNote?: string;
  };
};

function buildDiagnosticOrder(
  locationId: number,
  orderTag?: string,
  orderNote?: string,
): Order {
  const firstItem = MenuStore.getState().items[0];
  const firstVariant = firstItem?.variants?.[0];
  if (!firstItem || !firstVariant) {
    throw new Error(
      "Menu is not loaded, so a diagnostic order cannot be created",
    );
  }

  return {
    order_id: 0,
    customer: {
      first_name: "POS",
      last_name: "Diagnostic",
      phone: "0",
      email: "diagnostic@zorgo.local",
      allow_marketing: false,
    },
    location_id: locationId,
    method_id: 3,
    type_id: 1,
    time_placed: new Date(),
    time_requested: 5,
    items: [
      {
        item_id: firstVariant.item_id,
        name: firstItem.name,
        quantity: 1,
        price: firstVariant.price,
        components: [],
        selections: [],
        comments: orderNote ?? "POS diagnostics order",
      },
    ],
    order_status: 1,
    charges: [],
    meta: {
      source: "POS diagnostic",
      tags: orderTag ? [orderTag, "diagnostic"] : ["diagnostic"],
      is_scheduled: false,
      is_catering: false,
      is_third_party: false,
    },
  };
}

export function Mount() {
  const user = SessionStore((state) => state.user);
  const authBootstrapStatus = SessionStore(
    (state) => state.authBootstrapStatus,
  );
  const sessionId = SessionStore((state) => state.sessionId);
  const device = DeviceStore((state) => state.device);
  const activation = DeviceStore((state) => state.activation);

  const franchiseId = LocationStore((state) => state.franchiseId); // based off locationStore
  const locationId = LocationStore(
    (state) => state.selectedLocation?.location_id,
  );
  const orders = useOrderStore((state) => state.orders);
  const orderInQuestion = useGetOrderInQuestion();
  const timeInitialized = useGetTimeInitialized();
  const receiptConfig = ReceiptStore((state) => state.activeReceipt.config);

  const soundRef = useRef<Audio.Sound | null>(null);
  const seenIncomingOrderIdsRef = useRef<Set<number>>(new Set());
  const permissionsChannelRef = useRef<RealtimeChannel | null>(null);
  const diagnosticCommandInFlightRef = useRef(false);

  // Track which orders have been auto-queued for printing
  /*
	non-conditionals:
	start session store, start logStore
	*/
  useEffect(() => {
    const init = async () => {
      // Set supabase clients and start session immediately — none of this
      // requires Bluetooth permissions and should not be blocked by the dialog.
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

      // One serialized BLE permission flow shared with Stripe (see ensureAndroidBlePermissions).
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

    init();

    return () => {
      soundRef.current?.unloadAsync();
      SessionStore.getState().cleanup();
    };
  }, []);

  /*
	conditionals based on having a device object:
	set interaction metadata/signature, start heartbeat
	*/
  useEffect(() => {
    if (!device) {
      return;
    }
    LogStore.getState().setMetadata({
      app_version: DeviceStore.getState().appVersion,
      device_model: device.device_name || undefined,
      os: Platform.OS,
    });
    // Heartbeat lifecycle is owned only by the `[device, locationId]` effect below
    // so cleanups do not race and clear the interval without restarting it.
  }, [device]);

  // Signature must update when franchise/location resolve; flush interval should
  // not restart on every location change (see debug log duplicate initialize).
  useEffect(() => {
    if (!device) return;
    LogStore.getState().setSignature({
      project_id: "pos",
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

  useEffect(() => {
    if (!device) return;

    const completeCommand = async (
      commandId: string,
      status: "completed" | "failed",
      result: Record<string, unknown>,
      errorMessage?: string,
    ) => {
      const headers = await getAuthHeaders();
      await fetch(
        `${API_BASE_URL}/diagnostics/device/commands/${commandId}/complete`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            status,
            result,
            errorMessage,
          }),
        },
      );
    };

    const executeCommand = async (command: ClaimedDiagnosticCommand) => {
      const deviceId = String(command.device_id);
      const context = {
        diagnostic_run_id: command.diagnostic_run_id,
        diagnostic_command_id: command.command_id,
        device_id: deviceId,
        command_type: command.command_type,
      } as const;
      LogStore.getState().setActiveDiagnosticContext(context);

      try {
        const resolvedLocationId =
          LocationStore.getState().selectedLocation?.location_id;
        if (!resolvedLocationId) {
          throw new Error("No location selected for POS diagnostics");
        }

        if (command.command_type === "send_test_order") {
          const order = buildDiagnosticOrder(
            resolvedLocationId,
            command.payload?.orderTag,
            command.payload?.orderNote,
          );
          const orderId = await OrderStore.getState().createPosOrder(order);
          LogStore.getState().registerDiagnosticOrderContext(orderId, context);
          await completeCommand(command.command_id, "completed", { orderId });
          return;
        }

        if (command.command_type === "test_print_order") {
          let orderId = command.payload?.orderId;
          let printableOrder =
            typeof orderId === "number"
              ? OrderStore.getState().orders.find(
                  (order) => order.order_id === orderId,
                )
              : undefined;

          if (!printableOrder) {
            const order = buildDiagnosticOrder(
              resolvedLocationId,
              command.payload?.orderTag,
              command.payload?.orderNote ?? "POS diagnostics print order",
            );
            orderId = await OrderStore.getState().createPosOrder(order);
            LogStore.getState().registerDiagnosticOrderContext(
              orderId,
              context,
            );
            printableOrder = OrderStore.getState().orders.find(
              (entry) => entry.order_id === orderId,
            ) ?? {
              ...order,
              order_id: orderId,
              time_placed: new Date(),
            };
          }

          if (!orderId || !printableOrder) {
            throw new Error("Unable to resolve an order for print diagnostics");
          }

          LogStore.getState().registerDiagnosticOrderContext(orderId, context);
          addToPrintQueue(printableOrder, true);
          await completeCommand(command.command_id, "completed", { orderId });
          return;
        }

        if (command.command_type === "test_reader_connectivity") {
          const success = await runReaderConnectivityDiagnostic();
          if (!success) {
            throw new Error(
              "Reader connectivity diagnostic did not connect a reader",
            );
          }
          await completeCommand(command.command_id, "completed", {
            readerConnected: true,
          });
          return;
        }

        await completeCommand(
          command.command_id,
          "failed",
          {},
          "Unsupported diagnostic command",
        );
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Diagnostic command failed";
        await completeCommand(command.command_id, "failed", {}, message);
      } finally {
        LogStore.getState().setActiveDiagnosticContext(null);
      }
    };

    const poll = async () => {
      if (diagnosticCommandInFlightRef.current) {
        return;
      }
      diagnosticCommandInFlightRef.current = true;
      try {
        const headers = await getAuthHeaders();
        const response = await fetch(
          `${API_BASE_URL}/diagnostics/device/claim-next`,
          {
            method: "POST",
            headers,
          },
        );
        const body = await response.json().catch(() => ({}));
        if (!response.ok || !body.command) {
          return;
        }
        await executeCommand(body.command as ClaimedDiagnosticCommand);
      } finally {
        diagnosticCommandInFlightRef.current = false;
      }
    };

    void poll();
    const interval = setInterval(() => {
      void poll();
    }, DIAGNOSTIC_POLL_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [device]);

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

  /*
	conditionals based on having a VALID device object:
	initialize locationStore
	*/
  useEffect(() => {
    LocationStore.getState()
      .initialize({
        user: user ?? undefined,
        ...(device ? { device } : {}),
      })
      .catch((err) =>
        console.error("[Mount] LocationStore.initialize failed:", err),
      );
  }, [user, device]);

  useEffect(() => {
    if (!user?.id) {
      if (permissionsChannelRef.current) {
        supabase.removeChannel?.(permissionsChannelRef.current);
        permissionsChannelRef.current = null;
      }
      return;
    }

    if (permissionsChannelRef.current) {
      supabase.removeChannel?.(permissionsChannelRef.current);
      permissionsChannelRef.current = null;
    }

    const channel = supabase
      .channel(`pos-permissions-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "permissions",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          void LocationStore.getState()
            .refreshAccessContext()
            .then((locations) => {
              console.log("[Mount] Permissions changed; refreshed locations", {
                userId: user.id,
                locationIds: locations.map((location) => location.location_id),
              });
            })
            .catch((error) =>
              console.error("[Mount] Permission refresh failed:", error),
            );
        },
      )
      .subscribe((status) => {
        console.log("[Mount] POS permission listener status:", status);
      });

    permissionsChannelRef.current = channel;

    return () => {
      supabase.removeChannel?.(channel);
      if (permissionsChannelRef.current === channel) {
        permissionsChannelRef.current = null;
      }
    };
  }, [user?.id]);

  /*
	conditionals based on having a based on having a franchiseId:
	initialize MenuStore, OrderStore, BrandingStore, ReceiptStore
	*/
  useEffect(() => {
    if (!franchiseId) {
      return;
    }

    MenuStore.getState().setFranchiseId(franchiseId);
    MenuStore.getState().start({
      franchiseId,
      platform: "pos",
      visibilityMode: "runtime",
    });
    BrandingStore.getState().initialize();
    ReceiptStore.getState().setSupabaseClient(supabase);
    ReceiptStore.getState().initialize().catch(console.error);

    return () => MenuStore.getState().cleanup();
  }, [franchiseId]);

  useEffect(() => {
    if (!franchiseId) {
      return;
    }
    AgentAlertStore.getState().setSupabaseClient(supabase);
    void AgentAlertStore.getState().fetchAlerts(franchiseId, locationId, "pos");
    AgentAlertStore.getState().subscribe(franchiseId, locationId, "pos");
    return () => {
      AgentAlertStore.getState().unsubscribe();
    };
  }, [franchiseId, locationId]);

  /*
	conditionals based on having a based on having a locationId:
	re-start orderstore if locationId changes to get fresh order data
	change locationId in cartStore to ensure carts are sent to the right location
	*/
  useEffect(() => {
    if (locationId) {
      OrderStore.getState().start(locationId); // pass locationId explicitly
      CartStore.getState().setLocationId(locationId);
      CashStore.getState().initialize(locationId);
    } else {
      CartStore.getState().resetOrder();
      CashStore.getState()._reset();
    }
    return () => OrderStore.getState().cleanup();
  }, [locationId]);

  useEffect(() => {
    if (!orders || orders.length === 0) return;

    const initializedAt = timeInitialized();
    if (!initializedAt) return;
    const appStartMs = new Date(initializedAt as any).getTime();
    if (isNaN(appStartMs)) return;

    const newOrders = orders.filter(
      (o) =>
        (o.order_status === 1 || o.order_status === 6) &&
        new Date(o.time_placed as any).getTime() > appStartMs,
    );

    if (newOrders.length === 0) return;

    if (soundRef.current) {
      soundRef.current.replayAsync(); // replayAsync works even if it already played
    }

    newOrders.forEach((order) => {
      if (!seenIncomingOrderIdsRef.current.has(order.order_id)) {
        seenIncomingOrderIdsRef.current.add(order.order_id);
        const diagnosticContext = LogStore.getState().getDiagnosticOrderContext(
          order.order_id,
        );
        void LogStore.getState().trackHealthSignal(
          buildPosSignal("order_received", {
            details: {
              order_id: order.order_id,
              order_status: order.order_status,
            },
            diagnosticRunId: diagnosticContext?.diagnostic_run_id,
            diagnosticCommandId: diagnosticContext?.diagnostic_command_id,
            deviceId: diagnosticContext?.device_id,
            commandType: diagnosticContext?.command_type,
          }),
        );
      }
      addToPrintQueue(order);
    });
  }, [orders, timeInitialized]);

  return (
    <>
      {authBootstrapStatus !== "loading" && !user && (
        <Redirect href="/settings" />
      )}
      <View style={{ position: "absolute", left: -3000 }}>
        <Receipt
          order={(orderInQuestion as any) ?? null}
          config={receiptConfig as any}
        />
      </View>
      <View style={{ position: "absolute", left: -3000 }}>
        <DrawerReport />
      </View>
    </>
  );
}

export default Mount;
