import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchAvailableUsers } from "../../utils/auth";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { Session, AuthChangeEvent } from "@supabase/supabase-js";
import { RootState, AppDispatch } from "../store";
import { supabase } from "../../supabase/supabase";

// Add global type declaration for authCleanupFunctions
declare global {
  interface Window {
    authCleanupFunctions?: Record<string, () => void>;
  }
}

// For React Native environment
interface GlobalWithAuth {
  authCleanupFunctions?: Record<string, () => void>;
}

// Make sure we have a global object in React Native
const global = globalThis as GlobalWithAuth;

// Expo Go/Web Client ID from Google Cloud
const expoGoGoogleClientId =
  "959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

interface SessionState {
  currentSession: Session | null;
  timeInitialized: number;
  displayMainContent: boolean;
  loginStatus: "logged_out" | "pending" | "logged_in" | "failed";
  isRefreshing: boolean;
  franchiseId: number | null;
}

interface FetchArgs {
  source?: "init" | "refresh" | "token_refresh";
}

const initialState: SessionState = {
  currentSession: null,
  timeInitialized: 0,
  displayMainContent: false,
  loginStatus: "logged_out",
  isRefreshing: false,
  franchiseId: null,
};

export const timeInitialized = createAsyncThunk(
  "session/timeInitialized",
  async () => {
    return Date.now();
  }
);

export const loginWithGoogle = createAsyncThunk<
  Session | null,
  void,
  { rejectValue: string }
>("session/loginWithGoogle", async (_, { rejectWithValue }) => {
  try {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession();
    if (sessionError) throw sessionError;
    if (sessionData?.session) {
      return sessionData.session;
    }

    const nativeRedirectTo = Platform.select({
      default: "zorgokiosk://authPages/locationSelect",
    });

    if (Platform.OS === "web") {
      console.log("Kiosk: Using browser redirect flow for Google Sign-in.");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: "localhost:8081/authPages/locationSelect",
          queryParams: {
            prompt: "consent",
          },
        },
      });
      if (error) throw error;
      return null;
    } else {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: nativeRedirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            prompt: "consent",
          },
        },
      });

      if (error) {
        return rejectWithValue(error.message || "Unable to sign in with OAuth");
      }

      if (!data.url) {
        return rejectWithValue("OAuth provider did not return a URL");
      }

      const result = await WebBrowser.openAuthSessionAsync(
        data.url,
        nativeRedirectTo
      );
      WebBrowser.dismissBrowser();

      if (result.type === "success") {
        const url = new URL(result.url);
        const hash = url.hash.substring(1);
        const params = new URLSearchParams(hash);

        const accessToken = params.get("access_token");
        const refreshToken = params.get("refresh_token");

        if (accessToken && refreshToken) {
          const { data: sessionData, error: setError } =
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
          if (setError) {
            return rejectWithValue(
              setError.message || "Unable to set session from URL"
            );
          }
          return sessionData.session;
        } else {
          console.log(
            "Tokens not found in redirect URL, relying on onAuthStateChange or manual refresh"
          );
          return null;
        }
      } else if (result.type === "cancel" || result.type === "dismiss") {
        return rejectWithValue("Login cancelled by user.");
      } else {
        return rejectWithValue("Login attempt failed.");
      }
    }
  } catch (err: any) {
    console.error("Google login failed:", err);
    return rejectWithValue(
      err.message || "An unexpected error occurred during login."
    );
  }
});

export const logoutUser = createAsyncThunk<void, void, { rejectValue: string }>(
  "session/logoutUser",
  async (_, { rejectWithValue }) => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error: any) {
      console.error("Logout failed:", error);
      return rejectWithValue(error.message || "Logout failed");
    }
  }
);

export const fetchCurrentSession = createAsyncThunk<
  { session: Session | null; source?: "init" | "refresh" | "token_refresh" },
  FetchArgs,
  { rejectValue: string; state: RootState }
>("session/fetchCurrentSession", async (args = {}, { rejectWithValue }) => {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) return rejectWithValue(error.message);
    return { session: data.session, source: args.source };
  } catch (err: any) {
    return rejectWithValue(err.message);
  }
});

export const initializeAuthListener = createAsyncThunk<
  { success: boolean },
  void,
  { dispatch: AppDispatch }
>("session/initializeAuthListener", async (_, { dispatch }) => {
  // Step 1: Get current session from Supabase IMMEDIATELY
  // This helps to combat race conditions with persisted state rehydration.
  console.log(
    "Kiosk: Initializing auth listener, first fetching current session..."
  );
  try {
    const { data: initialSessionData, error: initialSessionError } =
      await supabase.auth.getSession();
    if (initialSessionError) {
      console.error(
        "Kiosk: Error fetching initial session:",
        initialSessionError.message
      );
      dispatch(clearSessionData());
    } else {
      console.log(
        "Kiosk: Initial session fetched:",
        initialSessionData.session ? "Exists" : "Null"
      );
      if (initialSessionData.session) {
        dispatch(setSessionData(initialSessionData.session));
        // If session exists, trigger franchise ID fetch via fetchCurrentSession for middleware.
        dispatch(fetchCurrentSession({ source: "init" }));
      } else {
        dispatch(clearSessionData());
      }
    }
  } catch (e: any) {
    console.error(
      "Kiosk: Critical error during initial session fetch:",
      e.message
    );
    dispatch(clearSessionData());
  }

  // Step 2: Set up the onAuthStateChange listener for ongoing changes
  console.log("Kiosk: Setting up onAuthStateChange listener.");
  const {
    data: { subscription },
  } = supabase.auth.onAuthStateChange(
    async (event: AuthChangeEvent, session: Session | null) => {
      console.log(
        `Kiosk Auth Event: ${event}`,
        session ? "Session" : "No Session"
      );
      switch (event) {
        case "INITIAL_SESSION":
          if (session) {
            console.log(
              "Kiosk: INITIAL_SESSION event with session, ensuring state consistency."
            );
            dispatch(setSessionData(session));
          } else {
            console.log("Kiosk: INITIAL_SESSION event with no session.");
            dispatch(clearSessionData());
          }
          break;
        case "SIGNED_IN":
          console.log("Kiosk: SIGNED_IN event.");
          dispatch(setSessionData(session));
          dispatch(fetchCurrentSession({ source: "init" }));
          break;
        case "SIGNED_OUT":
          console.log("Kiosk: SIGNED_OUT event.");
          dispatch(clearSessionData());
          break;
        case "TOKEN_REFRESHED":
          console.log("Kiosk: TOKEN_REFRESHED event.");
          dispatch(setSessionData(session));
          dispatch(fetchCurrentSession({ source: "token_refresh" }));
          break;
        case "USER_UPDATED":
          console.log("Kiosk: USER_UPDATED event.");
          if (session) {
            dispatch(setSessionData(session));
          }
          break;
        case "PASSWORD_RECOVERY":
          console.log("Kiosk: PASSWORD_RECOVERY event.");
          break;
        default:
          console.log(`Kiosk Auth Event (Unhandled): ${event}`);
          break;
      }
    }
  );

  // Store the unsubscribe function in a way that won't trigger serialization errors
  // We'll access it through a closure instead of returning it directly
  if (subscription) {
    // Create a global cleanup registry to manage auth subscriptions
    // Use global object instead of window for React Native compatibility
    if (!global.authCleanupFunctions) {
      global.authCleanupFunctions = {};
    }

    // Store cleanup function with a unique key
    const cleanupKey = `auth_listener_${Date.now()}`;
    global.authCleanupFunctions[cleanupKey] = () => {
      console.log("Kiosk: Unsubscribing from auth state changes.");
      subscription.unsubscribe();
      if (global.authCleanupFunctions) {
        delete global.authCleanupFunctions[cleanupKey];
      }
    };
  }

  return { success: true }; // Return a serializable object
});

const sessionSlice = createSlice({
  name: "session",
  initialState,
  reducers: {
    setSessionData: (state, action: PayloadAction<Session | null>) => {
      state.currentSession = action.payload;
      if (action.payload) {
        state.loginStatus = "logged_in";
        state.displayMainContent = true;
      } else {
        state.loginStatus = "logged_out";
        state.displayMainContent = false;
        state.currentSession = null;
        state.franchiseId = null;
      }
    },
    setDisplayMainContent: (state, action: PayloadAction<boolean>) => {
      state.displayMainContent = action.payload;
    },
    clearSessionData: (state) => {
      state.currentSession = null;
      state.loginStatus = "logged_out";
      state.displayMainContent = false;
      state.isRefreshing = false;
      state.franchiseId = null;
    },
    setFranchiseId: (state, action: PayloadAction<number | null>) => {
      state.franchiseId = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginWithGoogle.pending, (state) => {
        state.loginStatus = "pending";
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        if (action.payload) {
          state.currentSession = action.payload;
          state.loginStatus = "logged_in";
          state.displayMainContent = true;
        }
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.loginStatus = "failed";
        console.error("Login failed:", action.payload);
      })
      .addCase(logoutUser.fulfilled, (state) => {
        // Handled by onAuthStateChange SIGNED_OUT or direct reducer clearSessionData
      })
      .addCase(logoutUser.rejected, (state, action) => {
        console.error("Logout failed:", action.payload);
      })
      .addCase(fetchCurrentSession.pending, (state, action) => {
        const source = action.meta.arg?.source;
        if (source === "token_refresh") {
          state.isRefreshing = true;
        } else {
          state.loginStatus = "pending";
        }
      })
      .addCase(fetchCurrentSession.fulfilled, (state, action) => {
        state.isRefreshing = false;
        if (action.payload.session) {
          state.currentSession = action.payload.session;
          state.loginStatus = "logged_in";
          state.displayMainContent = true;
        } else {
          state.currentSession = null;
          state.loginStatus = "logged_out";
          state.displayMainContent = false;
        }
      })
      .addCase(fetchCurrentSession.rejected, (state, action) => {
        state.isRefreshing = false;
        state.loginStatus = "failed";
        state.currentSession = null;
        state.displayMainContent = false;
        console.error("Fetch session rejected:", action.payload);
      })
      .addCase(timeInitialized.fulfilled, (state, action) => {
        state.timeInitialized = action.payload;
      });
  },
});

export const {
  setSessionData,
  setDisplayMainContent,
  clearSessionData,
  setFranchiseId,
} = sessionSlice.actions;

export default sessionSlice.reducer;
