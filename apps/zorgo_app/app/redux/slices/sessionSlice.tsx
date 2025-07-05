import { createSlice, PayloadAction, createAsyncThunk } from "@reduxjs/toolkit";
import { fetchAvailableUsers } from "@/app/utils/auth";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import * as AuthSession from "expo-auth-session";
import { makeRedirectUri } from "expo-auth-session";
import Constants from "expo-constants";
import { Session } from "@supabase/supabase-js";
import { RootState } from "../store";
import { AppDispatch } from "../store";
import { supabase } from "@/app/supabase/supabase";

// Expo Go/Web Client ID from Google Cloud
const expoGoGoogleClientId =
  "959654249401-dm6nbi27rj605ul1nkt8o2imb8f7daff.apps.googleusercontent.com";

interface SessionState {
  currentSession: any | null;
  timeInitialized: string | number | Date;
  displayMainContent: boolean;
  serverConnected: boolean;
  loginStatus: string;
  isRefreshing: boolean; // Add this to track refresh state
}

interface FetchArgs {
  source?: "init" | "refresh" | "token_refresh";
}

const initialState: SessionState = {
  currentSession: null,
  timeInitialized: 0,
  displayMainContent: false,
  serverConnected: false,
  loginStatus: "logged_out",
  isRefreshing: false,
};

export const timeInitialized = createAsyncThunk(
  "session/timeInitialized",
  async (_, { rejectWithValue }) => {
    const currentTime = new Date().getTime();
    return currentTime;
  },
);

export const loginWithGoogle = createAsyncThunk(
  "session/loginWithGoogle",
  async (_, { rejectWithValue }) => {
    try {
      // get current supabase session
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (data?.session) {
        return data;
      } else {
        if (Platform.OS === "web") {
          console.log("Using browser redirect flow for Google Sign-in.");
          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: `http://localhost:8081/authPages/login`,
              queryParams: {
                prompt: "select_account",
              },
            },
          });

          if (error) {
            throw error;
          }
          return null;
        } else {
          const redirectUrl = "com.anonymous.zorgoapplication://main/orders";
          console.log("Redirect URL:", redirectUrl);

          const { data, error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: redirectUrl,
              skipBrowserRedirect: true,
              queryParams: {
                prompt: "select_account",
              },
            },
          });

          if (error) {
            return rejectWithValue(error || "Unable to sign in with OAuth");
          }

          const result = await WebBrowser.openAuthSessionAsync(
            data.url,
            redirectUrl,
          );

          WebBrowser.dismissBrowser();

          if (result.type === "success") {
            const resultUrl = result.url;
            console.log("Result URL:", resultUrl);
            const url = new URL(resultUrl);
            let params = new URLSearchParams(url.hash.slice(1));
            if (!params.get("access_token")) {
              params = new URLSearchParams(url.search);
            }
            const access_token = params.get("access_token");
            const refresh_token = params.get("refresh_token");

            if (!access_token || !refresh_token) {
              throw new Error("Tokens not found in redirect URL");
            }

            const { error: authError } = await supabase.auth.setSession({
              access_token,
              refresh_token,
            });

            if (authError) {
              return rejectWithValue(authError || "Unable to set session");
            }
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  },
);

export const logoutUser = createAsyncThunk(
  "session/logoutUser",
  async (_, { rejectWithValue }) => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      return true;
    } catch (error: any) {
      return rejectWithValue(error.message || "Logout failed");
    }
  },
);

export const fetchCurrentSession = createAsyncThunk(
  "session/fetchCurrentSession",
  async (args: FetchArgs = {}, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) return rejectWithValue(error.message);
      if (!data.session) return rejectWithValue("No session found");

      return { session: data.session, source: args.source };
    } catch (err: any) {
      return rejectWithValue(err.message);
    }
  },
);

export const sessionListener = createAsyncThunk(
  "session/sessionListener",
  async (_, { dispatch }) => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log("Auth event:", event);

      switch (event) {
        case "SIGNED_IN":
          dispatch(setSessionData(session));
          dispatch(fetchCurrentSession({ source: "init" }));
          break;
        case "TOKEN_REFRESHED":
          console.log("Token refreshed, updating session");
          dispatch(setSessionData(session));
          dispatch(fetchCurrentSession({ source: "token_refresh" }));
          break;
        case "SIGNED_OUT":
          dispatch(clearSessionData());
          break;
        default:
          // For other events, just update the session data
          dispatch(setSessionData(session));
          break;
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  },
);

export const pingServer = createAsyncThunk(
  "session/ping",
  async (_, { rejectWithValue }) => {
    try {
      const { data, error } = await supabase
        .from("connection_test")
        .select("*")
        .eq("id", 1)
        .single();
      if (error) {
        return rejectWithValue(error);
      }
      return data;
    } catch (err) {
      return rejectWithValue(err);
    }
  },
);

const sessionSlice = createSlice({
  name: "session",
  initialState,
  reducers: {
    setSessionData: (state, action: PayloadAction<any | null>) => {
      state.currentSession = action.payload;
      if (action.payload) {
        state.loginStatus = "logged_in";
      }
    },
    setDisplayMainContent: (state, action: PayloadAction<boolean>) => {
      state.displayMainContent = action.payload;
    },
    clearSessionData: (state) => {
      state.currentSession = null;
      state.loginStatus = "logged_out";
      state.isRefreshing = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentSession.pending, (state, action) => {
        // Only set to null if this isn't a token refresh
        const source = action.meta.arg?.source;
        if (source === "token_refresh") {
          state.isRefreshing = true;
        } else if (!state.currentSession) {
          // Only clear if no existing session
          state.currentSession = null;
        }
      })
      .addCase(fetchCurrentSession.fulfilled, (state, action) => {
        state.currentSession = action.payload.session;
        state.loginStatus = "logged_in";
        state.isRefreshing = false;
      })
      .addCase(fetchCurrentSession.rejected, (state, action) => {
        // Only clear session if this wasn't a token refresh attempt
        const source = action.meta.arg?.source;
        if (source !== "token_refresh") {
          state.currentSession = null;
          state.loginStatus = "logged_out";
        }
        state.isRefreshing = false;
      })
      .addCase(timeInitialized.fulfilled, (state, action) => {
        state.timeInitialized = action.payload;
      })
      .addCase(timeInitialized.rejected, (state, action) => {
        state.timeInitialized = 0;
      })
      .addCase(pingServer.fulfilled, (state, action) => {
        state.serverConnected = true;
      })
      .addCase(pingServer.rejected, (state, action) => {
        state.serverConnected = false;
      })
      .addCase(loginWithGoogle.rejected, (state, action) => {
        state.loginStatus = "failed";
      })
      .addCase(loginWithGoogle.fulfilled, (state, action) => {
        state.loginStatus = "logged_in";
      })
      .addCase(logoutUser.fulfilled, (state, action) => {
        state.loginStatus = "logged_out";
      });
  },
});

export const { setSessionData, setDisplayMainContent, clearSessionData } =
  sessionSlice.actions;
export default sessionSlice.reducer;
