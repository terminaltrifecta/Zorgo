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
import { ThunkDispatch } from "redux-thunk";
import { supabase } from "../../supabase/supabase";
import { fetchLocations, selectLocation } from "../slices/restaurantSlice";
import { Location } from "../../interfaces";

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
              if (locations && locations.length > 0) {
                if (locations.length === 1) {
                  const location = locations[0];
                  dispatch(selectLocation(location));
                  dispatch(setFranchiseId(location.franchise_id));
                  console.log(
                    "Kiosk: Single location found. Franchise ID set to:",
                    location.franchise_id
                  );
                  dispatch(enableInterfacesThunk());
                  dispatch(discoverPrintersThunk({ timeout: 5000 }));
                  console.log("Kiosk: Navigating to main kiosk page.");
                  router.replace("/main/kiosk");
                } else {
                  console.log(
                    "Kiosk: Multiple locations found. Navigating to location selection."
                  );
                  router.replace("/authPages/locationSelect");
                }
              } else {
                console.error(
                  "Kiosk: No locations found for user:",
                  currentSession.user.id
                );
                dispatch(clearSessionData());
                setTimeout(() => {
                  if (router.canGoBack()) router.dismissAll();
                  router.replace("/");
                }, 0);
              }
            } else {
              console.error(
                "Kiosk: Failed to fetch locations for user:",
                currentSession.user.id
              );
              dispatch(clearSessionData());
              setTimeout(() => {
                if (router.canGoBack()) router.dismissAll();
                router.replace("/");
              }, 0);
            }
          } catch (error) {
            console.error("Kiosk: Error during post-login flow:", error);
            dispatch(clearSessionData());
            setTimeout(() => {
              if (router.canGoBack()) router.dismissAll();
              router.replace("/");
            }, 0);
          }
        })();
      } else {
        console.log(
          "Kiosk: No active session after fetchCurrentSession, redirecting to login. Source:",
          source
        );
        dispatch(clearSessionData());
        setTimeout(() => {
          if (router.canGoBack()) router.dismissAll();
          router.replace("/");
        }, 0);
      }
    } else if (logoutUser.fulfilled.match(action)) {
      console.log("Kiosk: Logout fulfilled, redirecting to login.");
      dispatch(clearSessionData());
      setTimeout(() => {
        if (router.canGoBack()) router.dismissAll();
        router.replace("/");
      }, 0);
    } else if (fetchCurrentSession.rejected.match(action)) {
      const source = action.meta?.arg?.source;
      if (source !== "token_refresh") {
        console.log(
          "Kiosk: Fetch session rejected (and not a token refresh), redirecting to login."
        );
        dispatch(clearSessionData());
        setTimeout(() => {
          if (router.canGoBack()) router.dismissAll();
          router.replace("/");
        }, 0);
      } else {
        console.log(
          "Kiosk: Token refresh failed, but keeping current session state."
        );
      }
    }
    return result;
  };

export default sessionMiddleware;
