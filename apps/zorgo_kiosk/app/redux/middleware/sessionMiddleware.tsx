import { router } from "expo-router";
import {
  fetchCurrentSession,
  clearSessionData,
  logoutUser,
  setFranchiseId,
  loginWithGoogle
} from "../slices/sessionSlice";
import {
  enableInterfacesThunk,
  discoverPrintersThunk,
} from "../slices/printSlice";
import { Middleware } from "@reduxjs/toolkit";
import { RootState, AppDispatch } from "../store";
import { ThunkDispatch } from "redux-thunk";
import { supabase } from "../../supabase/supabase";

async function getFranchiseIdForUser(userId: string): Promise<number | null> {
  console.log("Kiosk: Attempting to fetch franchise_id for user:", userId, "from 'locations' table.");

  try {
    const { data, error } = await supabase
      .from("locations")
      .select("franchise_id")
      .eq("user_id", userId)
      .limit(1)
      .single();

    if (error) {
      // PGRST116 means no rows were found, which is a valid case for an unauthorized user.
      if (error.code === "PGRST116") {
        console.warn("Kiosk: No location record found for user (user not assigned to a location in 'locations' table):", userId);
        return null;
      }
      console.error("Kiosk: Error fetching franchise_id from Supabase 'locations' table:", error.message);
      return null;
    }

    if (data && typeof data.franchise_id === 'number') {
      console.log("Kiosk: Successfully fetched franchise_id:", data.franchise_id, "for user:", userId);
      return data.franchise_id;
    } else {
      console.warn("Kiosk: No franchise_id found or data invalid for user:", userId, "Data:", data);
      return null;
    }
  } catch (e: any) {
    console.error("Kiosk: Exception while fetching franchise_id:", e.message);
    return null;
  }
}

const sessionMiddleware: Middleware<{}, RootState> = 
  (store) => 
  (next) => 
  (action: any) => {
    const result = next(action);
    const dispatch = store.dispatch as AppDispatch;

    if (loginWithGoogle.fulfilled.match(action)) {
        console.log("Kiosk: loginWithGoogle.fulfilled, dispatching fetchCurrentSession to consolidate.");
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
        console.log("Kiosk: Session active, attempting to fetch franchise ID and navigate.");
        (async () => {
          try {
            const franchiseId = await getFranchiseIdForUser(currentSession.user.id);
            if (franchiseId) {
              dispatch(setFranchiseId(franchiseId));
              console.log("Kiosk: Franchise ID set to:", franchiseId);
              dispatch(enableInterfacesThunk());
              dispatch(discoverPrintersThunk({ timeout: 5000 }));
              console.log("Kiosk: Navigating to main kiosk page.");
              router.replace("/main/kiosk");
            } else {
              console.error("Kiosk: Failed to get franchise ID for user:", currentSession.user.id);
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
        console.log("Kiosk: No active session after fetchCurrentSession, redirecting to login. Source:", source);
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
        console.log("Kiosk: Fetch session rejected (and not a token refresh), redirecting to login.");
        dispatch(clearSessionData());
        setTimeout(() => {
          if (router.canGoBack()) router.dismissAll();
          router.replace("/");
        }, 0);
      } else {
        console.log("Kiosk: Token refresh failed, but keeping current session state.");
      }
    }
    return result;
  };

export default sessionMiddleware;
