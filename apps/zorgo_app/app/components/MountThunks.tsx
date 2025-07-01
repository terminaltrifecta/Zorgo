import { useEffect } from "react";
import {
  fetchCategories,
  fetchMenuItems,
} from "../redux/slices/restaurantSlice";
import { useAppDispatch } from "../redux/store"; // Adjust the import path
import { fetchCurrentSession } from "../redux/slices/sessionSlice";
import { fetchPromotions } from "../redux/slices/restaurantSlice";
import { fetchModifications } from "../redux/slices/restaurantSlice";
import {
  discoverPrintersThunk,
  enableInterfacesThunk,
  selectPrinterThunk,
} from "../redux/slices/printSlice";
import { fetchPastOrdersThunk } from "../redux/slices/orderSlice";
import { startSupabaseSubscriptionThunk } from "../redux/slices/orderSlice";
import { timeInitialized } from "../redux/slices/sessionSlice";
import { store } from "../redux/store";
import { logoutUser } from "../redux/slices/sessionSlice";
import { startPrintRequestSubscriptionThunk } from "../redux/slices/printSlice";
import { fetchTemplatesThunk } from "../redux/slices/receiptSlice";
/*
this file is the component where all stthe async thunks are mounted
async thunks are shit like supabase requests and stuff
the thunks are stored in redux slices
*/

function MountThunks() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    // fetchLocations is now handled by sessionMiddleware with proper userId
    store.dispatch(fetchCategories());
    store.dispatch(fetchMenuItems());
    store.dispatch(fetchModifications());
    store.dispatch(fetchPastOrdersThunk());
    store.dispatch(startPrintRequestSubscriptionThunk());
    //printer data
    store.dispatch(timeInitialized());
    // Load receipt templates
    store.dispatch(fetchTemplatesThunk());
  }, [dispatch]);

  return null;
}

export default MountThunks;
