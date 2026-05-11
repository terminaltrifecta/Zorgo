import { useEffect, useRef } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { DeviceStore, SessionStore } from "@zorgo/native/store";
import { supabase } from "@zorgo/native/utils/supabase";
import { LocationStore } from "@zorgo/universal/store";

export function usePosLocationAccess({
  user,
  device,
}: {
  user: ReturnType<typeof SessionStore.getState>["user"];
  device: ReturnType<typeof DeviceStore.getState>["device"];
}) {
  const permissionsChannelRef = useRef<RealtimeChannel | null>(null);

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
}
