import { useEffect } from "react";
import { supabase } from "@zorgo/native/utils/supabase";
import MenuStore from "@zorgo/universal/store/MenuStore";
import {
  AgentAlertStore,
  BrandingStore,
  CartStore,
  LocationStore,
  PromotionStore,
  ReceiptStore,
} from "@zorgo/universal/store";
import { Platforms } from "@zorgo/universal/interfaces";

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
    BrandingStore.getState().initialize();
    ReceiptStore.getState().setSupabaseClient(supabase);
    ReceiptStore.getState().initialize().catch(console.error);

    (async () => {
      await PromotionStore.getState().getActivePromotions(
        franchiseId,
        locationId ?? undefined,
        Platforms.Pos,
      );
      CartStore.getState().checkBestPromo();
      MenuStore.getState().start({
        franchiseId,
        platform: Platforms.Pos,
        visibilityMode: "runtime",
      });
    })();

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
