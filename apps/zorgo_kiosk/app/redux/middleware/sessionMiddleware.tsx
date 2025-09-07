import { router } from "expo-router";
import {
  fetchCurrentSession,
  clearSessionData,
  logoutUser,
  setFranchiseId,
  loginWithGoogle,
} from "../slices/sessionSlice";
import {
  enableInterfacesThunk,
  discoverPrintersThunk,
} from "../slices/printSlice";
import { Middleware } from "@reduxjs/toolkit";
import { RootState, AppDispatch } from "../store";
import { fetchLocations, selectLocation, fetchCategories, fetchMenuItems, fetchComponents } from "../slices/restaurantSlice";
import { Location } from "../../interfaces";
import {
  isRootLayoutMounted,
  waitForRootLayout,
} from "../../utils/layoutUtils";

// Create a navigation wrapper function that uses router
const navigate = (route: string, shouldDismissAll = false) => {
  if (shouldDismissAll && router.canGoBack()) router.dismissAll();
  router.replace(route);
};

const sessionMiddleware: Middleware<{}, RootState> =
  (store) => (next) => (action: any) => {
    const result = next(action);
    const dispatch = store.dispatch as AppDispatch;

    if (loginWithGoogle.fulfilled.match(action)) {
      console.log(
        "Kiosk: loginWithGoogle.fulfilled, dispatching fetchCurrentSession to consolidate."
      );
      dispatch(fetchCurrentSession({ source: "init" }));
    }

    if (fetchCurrentSession.fulfilled.match(action)) {
      const { currentSession } = store.getState().session;
      const source = action.payload?.source;

      if (source === "token_refresh") {
        console.log("Kiosk: Token refreshed successfully, session updated.");
        return result;
      }

      if (currentSession?.user?.id) {
        console.log(
          "Kiosk: Session active, attempting to fetch locations and navigate."
        );
        (async () => {
          try {
            const fetchLocationsAction = await dispatch(
              fetchLocations(currentSession.user.id)
            );
            if (fetchLocations.fulfilled.match(fetchLocationsAction)) {
              const locations = fetchLocationsAction.payload as Location[];
              console.log("Kiosk: DEBUG - Fetched locations:", JSON.stringify(locations, null, 2));
              if (locations && locations.length > 0) {
                if (locations.length === 1) {
                  const location = locations[0];
                  console.log("Kiosk: DEBUG - Single location details:", JSON.stringify(location, null, 2));
                  dispatch(selectLocation(location));
                  dispatch(setFranchiseId(location.franchise_id));
                  console.log(
                    "Kiosk: Single location found. Franchise ID set to:",
                    location.franchise_id
                  );
                  
                  // Fetch menu data for the franchise
                  if (location.franchise_id) {
                    console.log("Kiosk: Fetching menu data for franchise:", location.franchise_id);
                    dispatch(fetchCategories(location.franchise_id));
                    dispatch(fetchMenuItems(location.franchise_id));
                    dispatch(fetchComponents(location.franchise_id));
                  }
                  
                  dispatch(enableInterfacesThunk());
                  dispatch(discoverPrintersThunk({ timeout: 5000 }));
                  console.log("Kiosk: Navigating to main kiosk page.");
                  waitForRootLayout(navigate, "/main/phone-lookup");
                } else {
                  console.log(
                    "Kiosk: Multiple locations found. Navigating to location selection."
                  );
                  waitForRootLayout(navigate, "/authPages/locationSelect");
                }
              } else {
                console.error(
                  "Kiosk: No locations found for user:",
                  currentSession.user.id
                );
                dispatch(clearSessionData());
                waitForRootLayout(navigate, "/", true);
              }
            } else {
              console.error(
                "Kiosk: Failed to fetch locations for user:",
                currentSession.user.id
              );
              dispatch(clearSessionData());
              waitForRootLayout(navigate, "/", true);
            }
          } catch (error) {
            console.error("Kiosk: Error during post-login flow:", error);
            dispatch(clearSessionData());
            waitForRootLayout(navigate, "/", true);
          }
        })();
      } else {
        console.log(
          "Kiosk: No active session after fetchCurrentSession, redirecting to login. Source:",
          source
        );
        dispatch(clearSessionData());
        waitForRootLayout(navigate, "/", true);
      }
    } else if (logoutUser.fulfilled.match(action)) {
      console.log("Kiosk: Logout fulfilled, redirecting to login.");
      dispatch(clearSessionData());
      waitForRootLayout(navigate, "/", true);
    } else if (fetchCurrentSession.rejected.match(action)) {
      const source = action.meta?.arg?.source;
      if (source !== "token_refresh") {
        console.log(
          "Kiosk: Fetch session rejected (and not a token refresh), redirecting to login."
        );
        dispatch(clearSessionData());
        waitForRootLayout(navigate, "/", true);
      } else {
        console.log(
          "Kiosk: Token refresh failed, but keeping current session state."
        );
      }
    }

    return result;
  };

export default sessionMiddleware;
