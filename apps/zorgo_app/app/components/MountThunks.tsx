import { useEffect } from "react";
import {
  fetchCategories,
  fetchLocations,
  fetchMenuItems,
} from "../redux/slices/restaurantSlice";
import { useAppDispatch } from "../redux/store"; // Adjust the import path
import { fetchCurrentSession, sessionListener, recoverSession } from "../redux/slices/sessionSlice";
import { fetchPromotions } from "../redux/slices/restaurantSlice";
import { fetchModifications } from "../redux/slices/restaurantSlice";
import {
  discoverPrintersThunk,
  enableInterfacesThunk,
  selectPrinterThunk,
  restoreSelectedPrinterThunk,
} from "../redux/slices/printSlice";
import { fetchPastOrdersThunk } from "../redux/slices/orderSlice";
import { startSupabaseSubscriptionThunk } from "../redux/slices/orderSlice";
import { timeInitialized } from "../redux/slices/sessionSlice";
import { store } from "../redux/store";
import { logoutUser } from "../redux/slices/sessionSlice";
/*
this file is the component where all stthe async thunks are mounted
async thunks are shit like supabase requests and stuff
the thunks are stored in redux slices
*/

function MountThunks() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log("Initializing app...");
        
        // Initialize time
        dispatch(timeInitialized());
        
        // Set up auth state listener
        dispatch(sessionListener());
        
        // Try to recover existing session
        try {
          await dispatch(recoverSession()).unwrap();
          console.log("Session recovered successfully");
        } catch (error) {
          console.log("No existing session to recover:", error);
          // This is normal for first-time users or after logout
        }
        
        console.log("App initialization complete");
      } catch (error) {
        console.error("Error during app initialization:", error);
      }
    };

    initializeApp();
  }, [dispatch]);

  return null;
}

export default MountThunks;
