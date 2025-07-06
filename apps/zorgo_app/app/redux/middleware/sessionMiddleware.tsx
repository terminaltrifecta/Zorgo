import { fetchLocations } from "../slices/restaurantSlice";
import { router } from "expo-router";
import { setDisplayMainContent } from "../slices/sessionSlice";
import { fetchCurrentSession } from "../slices/sessionSlice";
import { logoutUser } from "../slices/sessionSlice";
import { clearSessionData } from "../slices/sessionSlice";
import {
  enableInterfacesThunk,
  selectPrinterThunk,
} from "../slices/printSlice";
import { discoverPrintersThunk } from "../slices/printSlice";
import {
  fetchPastOrdersThunk,
  fetchCurrentOrdersThunk,
  startSupabaseSubscriptionThunk,
  attemptReconnectThunk,
} from "../slices/orderSlice";
import {
  fetchMenuItems,
  fetchCategories,
  fetchComponents,
} from "../slices/restaurantSlice";

const sessionRedirectMiddleware =
  (store: any) => (next: any) => (action: any) => {
    const result = next(action);

    if (action.type === "session/loginWithGoogle/fulfilled") {
      store.dispatch(fetchCurrentSession({ source: "init" }));
    }

    if (action.type === "session/fetchCurrentSession/fulfilled") {
      const { currentSession } = store.getState().session;
      const source = action.payload?.source;

      // Skip navigation logic for token refreshes - just update the session
      if (source === "token_refresh") {
        console.log("Token refreshed successfully, session updated");
        return result;
      }

      // Handle initial login and regular session fetches
      if (currentSession?.user?.role === "authenticated") {
        // Only dispatch these if it's not a token refresh
        if (source !== "token_refresh") {
          store.dispatch(fetchLocations(currentSession.user.id));
          store.dispatch(enableInterfacesThunk());
          store.dispatch(discoverPrintersThunk({ timeout: 5000 }));

          router.replace("/authPages/locationSelect");
        }
      } else {
        store.dispatch(logoutUser());
      }
    }

    if (action.type === "restaurant/selectLocation") {
      store.dispatch(setDisplayMainContent(true));
      store.dispatch(fetchPastOrdersThunk());
      store.dispatch(fetchCurrentOrdersThunk()); // Fetch initial new/active orders
      const { SelectedLocation } = store.getState().restaurant;
      const franchiseId = SelectedLocation?.franchise_id;
      if (franchiseId) {
        store.dispatch(fetchMenuItems(franchiseId));
        store.dispatch(fetchCategories(franchiseId));
        store.dispatch(fetchComponents(franchiseId));
      }
      store.dispatch(startSupabaseSubscriptionThunk());
    }

    if (action.type === "session/logoutUser/fulfilled") {
      router.replace("/authPages/login");
      store.dispatch(setDisplayMainContent(false));
      store.dispatch(clearSessionData());
    }

    if (action.type === "session/fetchCurrentSession/rejected") {
      const source = action.meta?.arg?.source;

      // Only redirect to login if this wasn't a token refresh failure
      if (source !== "token_refresh") {
        router.replace("/authPages/login");
        store.dispatch(setDisplayMainContent(false));
      } else {
        console.log("Token refresh failed, but keeping current session");
      }
    }

    if (action.type === "printer/discoverPrinters/fulfilled") {
      const availablePrinters = store.getState().printer?.availablePrinters;
      if (availablePrinters?.[0]) {
        store.dispatch(selectPrinterThunk(availablePrinters[0]));
      }
    }

    // Auto-reconnect when subscription status becomes 'error'
    if (
      action.type === "orders/setSubscriptionStatus" &&
      action.payload === "error"
    ) {
      console.log("Subscription error detected, attempting reconnection...");
      store.dispatch(attemptReconnectThunk());
    }
  };

export default sessionRedirectMiddleware;
