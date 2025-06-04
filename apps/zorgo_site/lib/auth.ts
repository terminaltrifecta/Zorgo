import { supabase } from "./supabase";
import useAuthStore from "@/stores/authStore";

/**
 * Initiates the Google OAuth sign-in process.
 */
export const signInWithGoogle = async () => {
  const { setLoading, setError } = useAuthStore.getState();
  setLoading(true);
  setError(null);

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

  const redirectUrl = `${baseUrl}/auth/callback`;

  console.log(
    "[Zorgo Site] Constructed redirectUrl for Google OAuth:",
    redirectUrl
  );

  if (!process.env.NEXT_PUBLIC_BASE_URL) {
    console.warn(
      "NEXT_PUBLIC_BASE_URL is not set. Defaulting OAuth redirect to http://localhost:3000/auth/v1/callback. \n" +
        "Please set this in your environment variables for production."
    );
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: redirectUrl,
    },
  });

  if (error) {
    console.error("Error signing in with Google:", error);
    setError(error);
    setLoading(false);
  }
  // setLoading(false) will be handled by the auth listener on success/failure of OAuth
};

/**
 * Signs the user out.
 */
export const signOut = async () => {
  const { setLoading, setError, clearAuth } = useAuthStore.getState();
  setLoading(true);
  setError(null);
  const { error } = await supabase.auth.signOut();
  if (error) {
    console.error("Error signing out:", error);
    setError(error);
  } else {
    clearAuth(); // Clear auth state in Zustand store
  }
  setLoading(false);
};

/**
 * Initializes the Supabase auth listener and loads the initial session.
 * This should be called once when the app mounts (e.g., in the root layout).
 */
export const initializeAuthListener = () => {
  const { setSession, setLoading, setError, setInitialized, isInitialized } =
    useAuthStore.getState();

  if (isInitialized) {
    return; // Listener already initialized
  }

  setLoading(true);
  setInitialized(true); // Mark as initialized early to prevent multiple subscriptions

  // Get current session once on initialization
  supabase.auth
    .getSession()
    .then(({ data, error }) => {
      if (error) {
        console.error("Error getting initial session:", error);
        setError(error);
      }
      setSession(data.session);
      setLoading(false);
    })
    .catch((error) => {
      console.error("Unhandled error in getSession promise:", error);
      setError(error as Error);
      setLoading(false);
    });

  // Listen for auth state changes
  const { data: authListener } = supabase.auth.onAuthStateChange(
    async (event, session) => {
      console.log("Supabase auth event:", event, session);
      const {
        setSession: updateSession,
        clearAuth: clearAuthStore,
        setError: setAuthError,
      } = useAuthStore.getState();
      switch (event) {
        case "SIGNED_IN":
        case "TOKEN_REFRESHED":
        case "USER_UPDATED":
          updateSession(session);
          break;
        case "SIGNED_OUT":
          clearAuthStore();
          break;
        case "PASSWORD_RECOVERY":
          // Handle password recovery if needed
          break;
        default:
          break;
      }
    }
  );

  // Return the unsubscribe function
  return () => {
    if (
      authListener &&
      typeof authListener.subscription?.unsubscribe === "function"
    ) {
      authListener.subscription.unsubscribe();
    }
    // Reset initialization state if listener is torn down, though typically it runs for app lifetime
    // useAuthStore.getState().setInitialized(false);
  };
};
