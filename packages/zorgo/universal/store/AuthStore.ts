import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";

interface AuthState {
	session: Session | null;
	franchiseId?: number;
	user: User | null;
	loading: boolean;
	error: Error | null;
	isInitialized: boolean; // To track if the auth listener has been initialized
	setSession: (session: Session | null) => Promise<void>;
	setLoading: (loading: boolean) => void;
	setError: (error: Error | null) => void;
	clearAuth: () => void;
	setInitialized: (initialized: boolean) => void;
	signInWithGoogle(callbackPath?: string): Promise<void>;
	signOut: () => Promise<void>;
	initializeAuthListener: () => () => void;
}

const AuthStore = create<AuthState>()(
	devtools(
		(set, get) => ({
			session: null,
			user: null,
			loading: false,
			error: null,
			isInitialized: false,
			franchiseId: undefined,
			setSession: async (session) => {
				set({
					session,
					user: session?.user ?? null,
					loading: false,
					error: null,
				});

				// Automatically fetch franchiseId when user is set
				if (session?.user) {
					try {
						const { data, error } = await supabase
							.from("franchises")
							.select("franchise_id")
							.eq("manager_id", session.user.id)
							.single(); // update to support multiple franchises for one owner

						if (!error && data) {
							set({ franchiseId: data.franchise_id });
						}
					} catch (err) {
						console.error("Error fetching franchiseId:", err);
					}
				} else {
					set({ franchiseId: undefined });
				}
			},
			setLoading: (loading) => set({ loading }),
			setError: (error) => set({ error, loading: false }),
			clearAuth: () =>
				set({
					session: null,
					user: null,
					loading: false,
					error: null,
					franchiseId: undefined,
				}),
			setInitialized: (initialized) => set({ isInitialized: initialized }),

			/**
			 * Initiates the Google OAuth sign-in process.
			 */
			signInWithGoogle: async (callbackPath?: string) => {
				const { setLoading, setError } = AuthStore.getState();
				setLoading(true);
				setError(null);

				const baseUrl =
					process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

				let redirectUrl = `${baseUrl}/auth/callback`;
				if (callbackPath != null) redirectUrl = baseUrl + "/" + callbackPath;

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
						redirectTo: callbackPath,
					},
				});

				if (error) {
					console.error("Error signing in with Google:", error);
					setError(error);
					setLoading(false);
				}
				// setLoading(false) will be handled by the auth listener on success/failure of OAuth
			},

			/**
			 * Signs the user out.
			 */
			signOut: async () => {
				const { setLoading, setError, clearAuth } = AuthStore.getState();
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
			},

			initializeAuthListener: () => {
				const {
					setSession,
					setLoading,
					setError,
					setInitialized,
					isInitialized,
				} = AuthStore.getState();

				if (isInitialized) {
					return () => {}; // Listener already initialized
				}

				setLoading(true);
				setInitialized(true); // Optimistically set as initialized to prevent multiple subscriptions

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
						} = AuthStore.getState();
						switch (event) {
							case "INITIAL_SESSION":
								// Meaning they just signed in
								updateSession(session);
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
					// Reset initialization state if listener is torn down
					// setInitialized(false);
				};
			},
		}),
		{ name: "AuthStore" }
	)
);

export { AuthStore };
