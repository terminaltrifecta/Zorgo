import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import { FranchiseStatus, FranchiseStatusSchema } from "../schemas";
import { API_BASE_URL } from "../constants";
import { decodeJwtPayload } from "../utils/authUtils";
import { NO_ACCESS, resolveAccess, type Access } from "../capabilities";

interface AuthState {
	session: Session | null;
	user: User | null;
	loading: boolean;
	error: Error | null;
	isInitialized: boolean;
	franchiseStatus: FranchiseStatus;
	/** Roles + capability overrides, resolved from the same query as franchiseStatus. */
	access: Access;
	dashboardToken: string | null;
	setSession: (session: Session | null) => Promise<void>;
	setLoading: (loading: boolean) => void;
	setError: (error: Error | null) => void;
	clearAuth: () => void;
	setInitialized: (initialized: boolean) => void;
	setFranchiseStatus: (status: FranchiseStatus) => void;
	getFranchiseStatus: () => Promise<FranchiseStatus>;
	getToken: () => Promise<string | null>;
	signInWithGoogle: (options?: { forceAccountReselection?: boolean }) => Promise<void>;
	signOut: () => Promise<void>;
	initializeAuthListener: () => () => void;
}

const AuthStore = create<AuthState>()(
	devtools(
		(set, get) => ({
			session: null as Session | null,
			user: null as User | null,
			loading: false,
			error: null as Error | null,
			isInitialized: false,
			franchiseStatus: "guest" as FranchiseStatus,
			access: NO_ACCESS,
			dashboardToken: null as string | null,

			setFranchiseStatus: (status: FranchiseStatus) => set({ franchiseStatus: status }),

			getFranchiseStatus: async (): Promise<FranchiseStatus> => {
				const session = get().session;
				if (!session) {
					set({ franchiseStatus: "guest", access: NO_ACCESS });
					return "guest";
				}

				try {
					const access = await resolveAccess(supabase, session.user.id);
					set({ access });

					// Holding a franchise role *is* what healthy means. The requests
					// table only describes users who don't have one yet — and portal
					// admins never appear in it, so they are healthy by role instead.
					if (access.franchiseIds.length > 0 || access.portalRole === "admin") {
						set({ franchiseStatus: "healthy" });
						return "healthy";
					}

					const { data: request, error: reqErr } = await supabase
						.from("requests")
						.select("status")
						.eq("user_id", session.user.id)
						.maybeSingle();

					const status =
						reqErr || !request
							? "guest"
							: FranchiseStatusSchema.parse(request.status);
					set({ franchiseStatus: status });
					return status;
				} catch (err) {
					console.error("[AuthStore] Error determining franchise status:", err);
					set({ franchiseStatus: "guest", access: NO_ACCESS });
					return "guest";
				}
			},

			setSession: async (session) => {
				set({
					session,
					user: session?.user ?? null,
					loading: false,
					error: null,
				});

				// Determine franchise status whenever session changes
				if (session?.user) {
					await get().getFranchiseStatus();
				} else {
					set({ franchiseStatus: "guest", access: NO_ACCESS });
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
					franchiseStatus: "guest",
					access: NO_ACCESS,
					dashboardToken: null,
				}),

			getToken: async (): Promise<string | null> => {
				const { dashboardToken } = AuthStore.getState() as AuthState;
				if (dashboardToken) {
					const { exp } = decodeJwtPayload(dashboardToken);
					if (typeof exp === "number" && exp * 1000 > Date.now() + 60_000) return dashboardToken;
				}
				const { data: { session } } = await supabase.auth.getSession();
				if (!session?.access_token) return null;
				const res = await fetch(`${API_BASE_URL}/auth/dashboard-token`, {
					method: "POST",
					headers: { Authorization: `Bearer ${session.access_token}` },
				});
				if (!res.ok) return null;
				const { token } = await res.json();
				AuthStore.setState({ dashboardToken: token });
				return token as string;
			},
			setInitialized: (initialized) => set({ isInitialized: initialized }),

			/**
			 * Initiates the Google OAuth sign-in process.
			 * @param options.forceAccountReselection - When true, forces Google to show the account picker.
			 */
			signInWithGoogle: async (options?: { forceAccountReselection?: boolean }) => {
				const { setLoading, setError } = AuthStore.getState();
				setLoading(true);
				setError(null);

				// Use env var, or detect from current browser URL, or fallback to localhost for dev
				const baseUrl =
					process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

				const redirectUrl = `${baseUrl}/auth/callback`;

				console.log(
					"[Zorgo Site] Constructed redirectUrl for Google OAuth:",
					redirectUrl
				);

				const oauthOptions: {
					redirectTo: string;
					queryParams?: { prompt: string };
				} = {
					redirectTo: redirectUrl,
				};
				if (options?.forceAccountReselection) {
					oauthOptions.queryParams = { prompt: "select_account" };
				}

				const { error } = await supabase.auth.signInWithOAuth({
					provider: "google",
					options: oauthOptions,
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
				} else if (data.session) {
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
								AuthStore.setState({ dashboardToken: null });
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
