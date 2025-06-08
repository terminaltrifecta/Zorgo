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
  fetchModifications,
  fetchCategories,
} from "../slices/restaurantSlice";

const sessionRedirectMiddleware =
  (store: any) => (next: any) => (action: any) => {
    const result = next(action);

    if (action.type === "session/loginWithGoogle/fulfilled") {
      store.dispatch(fetchCurrentSession());
    }

    if (action.type === "session/fetchCurrentSession/fulfilled") {
      const { currentSession } = store.getState().session;
      if (currentSession.user.role === "authenticated") {
        store.dispatch(fetchLocations(currentSession.user.id));

        store.dispatch(enableInterfacesThunk());
        store.dispatch(discoverPrintersThunk({}));
        router.replace("/authPages/locationSelect");
      } else {
        store.dispatch(logoutUser());
      }
    }

    if (action.type === "restaurant/selectLocation") {
      store.dispatch(setDisplayMainContent(true));
      store.dispatch(fetchPastOrdersThunk());
      store.dispatch(fetchCurrentOrdersThunk()); // Fetch initial new/active orders
      store.dispatch(fetchMenuItems());

      store.dispatch(fetchCategories());
      store.dispatch(fetchModifications());

      //order data
      store.dispatch(startSupabaseSubscriptionThunk());
    }

    if (action.type === "session/logoutUser/fulfilled") {
      router.replace("/authPages/login");
      store.dispatch(setDisplayMainContent(false));
    }

    if (action.type === "session/fetchCurrentSession/rejected") {
      router.replace("/authPages/login");
      store.dispatch(setDisplayMainContent(false));
    }

    if (action.type === "session/logoutUser/fulfilled") {
      store.dispatch(clearSessionData());
    }

    if (action.type === "printer/discoverPrinters/fulfilled") {
      store.dispatch(selectPrinterThunk(store.printer.availablePrinters[0]));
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
