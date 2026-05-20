import { useEffect } from "react";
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



export function usePosFranchiseStores({
  franchiseId,
  locationId,
}: {
  franchiseId: ReturnType<typeof LocationStore.getState>["franchiseId"];
  locationId: number | undefined;
}) {
  useEffect(() => {
    if (!franchiseId) {
      return;
    }

    MenuStore.getState().setFranchiseId(franchiseId);
    BrandingStore.getState().initialize();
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
    void AgentAlertStore.getState().fetchAlerts(franchiseId, locationId, "pos");
    AgentAlertStore.getState().subscribe(franchiseId, locationId, "pos");
    return () => {
      AgentAlertStore.getState().unsubscribe();
    };
  }, [franchiseId, locationId]);
}
