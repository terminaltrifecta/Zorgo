import { useEffect } from "react";
import { CashStore, OrderStore } from "@zorgo/native/store";
import { CartStore, InventoryStore, LocationStore } from "@zorgo/universal/store";

type LocationId =
  | NonNullable<
      ReturnType<typeof LocationStore.getState>["selectedLocation"]
    >["location_id"]
  | undefined;

export function usePosLocationStores(locationId: LocationId) {
  useEffect(() => {
    if (locationId) {
      OrderStore.getState().start(locationId);
      CartStore.getState().setLocationId(locationId);
      CashStore.getState().initialize(locationId);
      InventoryStore.getState().fetchStock(locationId);
      InventoryStore.getState().fetchForecast(locationId);
    } else {
      CartStore.getState().resetOrder();
      CashStore.getState()._reset();
    }
    return () => OrderStore.getState().cleanup();
  }, [locationId]);
}
