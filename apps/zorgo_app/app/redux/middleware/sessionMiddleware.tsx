import { fetchLocations, selectAndSaveLocationSecurely, loadSelectedLocationSecurely, setSelectedLocation, saveSelectedLocationSecurely } from "../slices/restaurantSlice";
import { router } from "expo-router";
import { setDisplayMainContent } from "../slices/sessionSlice";
import { fetchCurrentSession, recoverSession } from "../slices/sessionSlice";
import { logoutUser } from "../slices/sessionSlice";
import { clearSessionData } from "../slices/sessionSlice";
import {
  enableInterfacesThunk,
  selectPrinterThunk,
  restoreSelectedPrinterThunk,
  selectAndSavePrinterSecurely,
} from "../slices/printSlice";
import { discoverPrintersThunk } from "../slices/printSlice";
import {
  fetchPastOrdersThunk,
  fetchCurrentOrdersThunk,
  startSupabaseSubscriptionThunk,
  attemptReconnectThunk,
  cleanupSubscriptionThunk,
} from "../slices/orderSlice";
import {
  fetchMenuItems,
  fetchCategories,
  fetchComponents,
  fetchBaseItems,
} from "../slices/restaurantSlice";

const sessionRedirectMiddleware =
  (store: any) => (next: any) => (action: any) => {
    const result = next(action);

    // Handle successful Google login
    if (action.type === "session/loginWithGoogle/fulfilled") {
      console.log("Google login successful, fetching current session");
      store.dispatch(fetchCurrentSession({ source: "init" }));
    }

    // Handle session recovery on app start
    if (action.type === "session/recoverSession/fulfilled") {
      console.log("Session recovered, setting up app state");
      const { currentSession } = store.getState().session;
      if (currentSession?.user?.role === "authenticated") {
        store.dispatch(fetchLocations(currentSession.user.id));
        store.dispatch(restoreSelectedPrinterThunk()); // Restore printer selection
        
        // Try to restore location from secure storage
        store.dispatch(loadSelectedLocationSecurely()).then((result: any) => {
          if (result.payload && result.payload !== null) {
            console.log("Location restored from secure storage, initializing main app content");
            
            // Set the location in Redux state
            store.dispatch(setSelectedLocation(result.payload));
            
            // Initialize main app content (same as manual location selection)
            store.dispatch(setDisplayMainContent(true));
            
            // Fetch order data
            store.dispatch(fetchPastOrdersThunk());
            store.dispatch(fetchCurrentOrdersThunk());
            
            // Fetch menu data with proper franchise ID
            const franchiseId = result.payload?.franchise_id;
            if (franchiseId) {
              store.dispatch(fetchBaseItems(franchiseId));
              store.dispatch(fetchMenuItems(franchiseId));
              store.dispatch(fetchCategories(franchiseId));
              store.dispatch(fetchComponents(franchiseId));
            }

            // Setup subscription with delay
            setTimeout(() => {
              console.log("Starting order subscription after restored location setup");
              store.dispatch(cleanupSubscriptionThunk()).then(() => {
                store.dispatch(startSupabaseSubscriptionThunk());
              });
            }, 500);
            
            // Navigate to main app since we have a restored location
            setTimeout(() => {
              router.replace("/main/orders");
            }, 100);
          } else {
            console.log("No location found in secure storage, showing locationSelect");
            setTimeout(() => {
              router.replace("/authPages/locationSelect");
            }, 100);
          }
        });
      }
    }

    // Handle token refresh - ensure subscription stays active
    if (action.type === "session/fetchCurrentSession/fulfilled" && 
        action.meta?.arg?.source === "refresh") {
      console.log("Token refreshed successfully, verifying subscription");
      const state = store.getState();
      const { subscriptionStatus } = state.orders;
      const { displayMainContent } = state.session;
      
      // If we're in main content but subscription is disconnected, reconnect
      if (displayMainContent && subscriptionStatus !== "connected") {
        console.log("Reconnecting subscription after token refresh");
        store.dispatch(attemptReconnectThunk());
      }
    }

    // Handle successful session fetch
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
          console.log("Session fetched successfully, setting up user data");
          store.dispatch(fetchLocations(currentSession.user.id));
          
          // Initialize printer interfaces and restore selection
          store.dispatch(enableInterfacesThunk());
          store.dispatch(restoreSelectedPrinterThunk());
          
          // Try to restore location from secure storage
          store.dispatch(loadSelectedLocationSecurely()).then((result: any) => {
            if (result.payload && result.payload !== null) {
              console.log("Location restored from secure storage, initializing main app content");
              
              // Set the location in Redux state
              store.dispatch(setSelectedLocation(result.payload));
              
              // Initialize main app content (same as manual location selection)
              store.dispatch(setDisplayMainContent(true));
              
              // Fetch all required data
              store.dispatch(fetchPastOrdersThunk());
              store.dispatch(fetchCurrentOrdersThunk());
              
              // Get franchise ID from restored location
              const franchiseId = result.payload?.franchise_id;
              if (franchiseId) {
                store.dispatch(fetchBaseItems(franchiseId));
                store.dispatch(fetchMenuItems(franchiseId));
                store.dispatch(fetchCategories(franchiseId));
                store.dispatch(fetchComponents(franchiseId));
              }

              // Setup subscription with delay (same as manual location selection)
              setTimeout(() => {
                console.log("Starting order subscription after restored location setup");
                store.dispatch(cleanupSubscriptionThunk()).then(() => {
                  store.dispatch(startSupabaseSubscriptionThunk());
                });
              }, 500);
              
              // Navigate to main app since we have a restored location
              setTimeout(() => {
                router.replace("/main/orders");
              }, 100);
            } else {
              console.log("No location found in secure storage, showing locationSelect");
              setTimeout(() => {
                router.replace("/authPages/locationSelect");
              }, 100);
            }
          });
        }
      } else {
        console.log("Invalid session, logging out");
        store.dispatch(logoutUser());
      }
    }

    // Handle location selection
    if (action.type === "restaurant/selectLocation") {
      console.log("Location selected, initializing main app content");
      
      // Save location securely (without calling selectLocation again)
      store.dispatch(saveSelectedLocationSecurely(action.payload));
      
      store.dispatch(setDisplayMainContent(true));
      
      // Fetch order data
      store.dispatch(fetchPastOrdersThunk());
      store.dispatch(fetchCurrentOrdersThunk());
      
      // Fetch menu data with proper franchise ID
      const { SelectedLocation } = store.getState().restaurant;
      const franchiseId = SelectedLocation?.franchise_id;
      if (franchiseId) {
        store.dispatch(fetchMenuItems(franchiseId));
        store.dispatch(fetchCategories(franchiseId));
        store.dispatch(fetchComponents(franchiseId));
      }

      // Ensure clean subscription setup with slight delay
      setTimeout(() => {
        console.log("Starting order subscription after location setup");
        store.dispatch(cleanupSubscriptionThunk()).then(() => {
          store.dispatch(startSupabaseSubscriptionThunk());
        });
      }, 500); // Small delay to ensure everything is ready
    }

    // Handle logout
    if (action.type === "session/logoutUser/fulfilled") {
      console.log("User logged out, cleaning up app state");
      
      // Clean up order subscription
      store.dispatch(cleanupSubscriptionThunk());
      
      // Navigate to login and clear display
      router.replace("/authPages/login");
      store.dispatch(setDisplayMainContent(false));
      store.dispatch(clearSessionData());
    }

    // Handle session fetch failures
    if (action.type === "session/fetchCurrentSession/rejected") {
      const source = action.meta?.arg?.source;

      // Only redirect to login if this wasn't a token refresh failure
      if (source !== "token_refresh") {
        console.log("Session fetch failed, redirecting to login");
        
        // Clean up subscriptions
        store.dispatch(cleanupSubscriptionThunk());
        
        router.replace("/authPages/login");
        store.dispatch(setDisplayMainContent(false));
      } else {
        console.log("Token refresh failed, but keeping current session");
      }
    }

    // Handle printer discovery completion - select first available if none selected
    if (action.type === "print/discoverPrinters/fulfilled") {
      const { selectedPrinter, availablePrinters } = store.getState().print;
      
      if (!selectedPrinter && availablePrinters.length > 0) {
        console.log("No printer selected, selecting first available:", availablePrinters[0].name);
        store.dispatch(selectAndSavePrinterSecurely(availablePrinters[0]));
      }
    }

    // Auto-reconnect when subscription status becomes 'error'
    if (
      action.type === "orders/setSubscriptionStatus" &&
      action.payload === "error"
    ) {
      const { subscriptionError, reconnectAttempts } = store.getState().orders;
      console.log(`Subscription error detected (attempt ${reconnectAttempts}):`, subscriptionError);
      
      // Don't reconnect if it's a configuration issue (CLOSED status)
      if (subscriptionError?.includes("closed") || subscriptionError?.includes("Realtime")) {
        console.log("Skipping reconnect - configuration issue detected");
        return result;
      }
      
      // Only attempt reconnect if we haven't exceeded max attempts and aren't already reconnecting
      if (reconnectAttempts < 5) {
        // Add a small delay to prevent rapid-fire reconnection attempts
        setTimeout(() => {
          const currentState = store.getState().orders;
          // Double-check we're still in error state and haven't started reconnecting
          if (currentState.subscriptionStatus === "error" && currentState.reconnectAttempts < 5) {
            store.dispatch(attemptReconnectThunk());
          }
        }, 1000);
      }
    }

    return result;
  };

export default sessionRedirectMiddleware;
