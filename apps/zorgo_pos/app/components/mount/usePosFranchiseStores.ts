import { useEffect } from "react";
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import {
  AgentAlertStore,
  BrandingStore,
  LocationStore,
  ReceiptStore,
} from "@zorgo/universal/store";

type LocationId =
  | NonNullable<
      ReturnType<typeof LocationStore.getState>["selectedLocation"]
    >["location_id"]
  | undefined;

export function usePosFranchiseStores({
  franchiseId,
  locationId,
}: {
  franchiseId: ReturnType<typeof LocationStore.getState>["franchiseId"];
  locationId: LocationId;
}) {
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
}
