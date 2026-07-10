import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase";
import LogStore from "./LogStore";
import { FranchiseStatus, FranchiseStatusSchema } from "../schemas";
import { API_BASE_URL } from "../constants";
import { decodeJwtPayload } from "../utils/authUtils";

export interface AuthState {
    session: Session | null;
    user: User | null;
    loading: boolean;
    error: Error | null;
    isInitialized: boolean;
    franchiseStatus: FranchiseStatus;
    franchiseStatusResolved: boolean;
    dashboardToken: string | null;
    setSession: (session: Session | null) => Promise<void>;
    setLoading: (loading: boolean) => void;
    setError: (error: Error | null) => void;
    clearAuth: () => void;
    setInitialized: (initialized: boolean) => void;
    setFranchiseStatus: (status: FranchiseStatus) => void;
    getFranchiseStatus: () => Promise<FranchiseStatus>;
    getToken: () => Promise<string | null>;
    signInWithGoogle: (options?: {
        forceAccountReselection?: boolean;
    }) => Promise<void>;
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
            franchiseStatusResolved: true,
            dashboardToken: null as string | null,

            setFranchiseStatus: (status: FranchiseStatus) =>
                set({ franchiseStatus: status, franchiseStatusResolved: true }),

            getFranchiseStatus: async (): Promise<FranchiseStatus> => {
                const userId = get().user?.id;
                if (!userId) {
                    set({ franchiseStatus: "guest", franchiseStatusResolved: true });
                    return "guest";
                }

                set({ franchiseStatusResolved: false });

                try {
                    // 1. Check permissions — if any exist, user is healthy
                    const { data: perms, error: permErr } = await supabase
                        .from("permissions")
                        .select("id")
                        .eq("user_id", userId)
                        .limit(1);

                    if (!permErr && perms && perms.length > 0) {
                        set({
                            franchiseStatus: "healthy",
                            franchiseStatusResolved: true,
                        });
                        return "healthy";
                    }

                    // 2. Check requests table
                    const { data: request, error: reqErr } = await supabase
                        .from("requests")
                        .select("status")
                        .eq("user_id", userId)
                        .maybeSingle();

                    if (reqErr || !request) {
                        set({
                            franchiseStatus: "guest",
                            franchiseStatusResolved: true,
                        });
                        return "guest";
                    }

                    const status = FranchiseStatusSchema.parse(request.status);
                    set({ franchiseStatus: status, franchiseStatusResolved: true });
                    return status;
                } catch (err) {
                    console.error(
                        "[AuthStore] Error determining franchise status:",
                        err,
                    );
                    set({
                        franchiseStatus: "guest",
                        franchiseStatusResolved: true,
                    });
                    return "guest";
                }
            },

            setSession: async (session) => {
                set({
                    session,
                    user: session?.user ?? null,
                    loading: false,
                    error: null,
                    franchiseStatusResolved: !session?.user,
                });

                // Determine franchise status whenever session changes
                if (session?.user) {
                    await get().getFranchiseStatus();
                } else {
                    set({
                        franchiseStatus: "guest",
                        franchiseStatusResolved: true,
                    });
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
                    franchiseStatusResolved: true,
                    dashboardToken: null,
                }),

            getToken: async () => {
                const { dashboardToken } = AuthStore.getState();
                if (dashboardToken) {
                    const { exp } = decodeJwtPayload(dashboardToken);
                    if (
                        typeof exp === "number" &&
                        exp * 1000 > Date.now() + 60_000
                    )
                        return dashboardToken;
                }
                const {
                    data: { session },
                } = await supabase.auth.getSession();
                if (!session?.access_token) return null;
                const res = await fetch(
                    `${API_BASE_URL}/auth/dashboard-token`,
                    {
                        method: "POST",
                        headers: {
                            Authorization: `Bearer ${session.access_token}`,
                        },
                    },
                );
                if (!res.ok) return null;
                const { token } = await res.json();
                AuthStore.setState({ dashboardToken: token });
                return token as string;
            },
            setInitialized: (initialized) =>
                set({ isInitialized: initialized }),

            /**
             * Initiates the Google OAuth sign-in process.
             * @param options.forceAccountReselection - When true, forces Google to show the account picker.
             */
            signInWithGoogle: async (options?: {
                forceAccountReselection?: boolean;
            }) => {
                const { setLoading, setError } = AuthStore.getState();
                setLoading(true);
                setError(null);

                // Use env var, or detect from current browser URL, or fallback to localhost for dev
                const baseUrl =
                    process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";

                const redirectUrl = `${baseUrl}/auth/callback`;

                console.log(
                    "[Zorgo Site] Constructed redirectUrl for Google OAuth:",
                    redirectUrl,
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
                    LogStore.getState().error(
                        "[Auth] Google sign-in failed: " + error.message,
                    );
                    LogStore.getState().reportError(error, true);
                    setError(error);
                    setLoading(false);
                }
                // setLoading(false) will be handled by the auth listener on success/failure of OAuth
            },

            /**
             * Signs the user out.
             */
            signOut: async () => {
                const { setLoading, setError, clearAuth } =
                    AuthStore.getState();
                setLoading(true);
                setError(null);
                const { error } = await supabase.auth.signOut();
                if (error) {
                    console.error("Error signing out:", error);
                    LogStore.getState().error(
                        "[Auth] Sign-out failed: " + error.message,
                    );
                    setError(error);
                } else {
                    LogStore.getState().info("[Auth] Signed out");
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
                            console.error(
                                "Error getting initial session:",
                                error,
                            );
                            LogStore.getState().error(
                                "[Auth] Initial session error: " +
                                    error.message,
                            );
                            LogStore.getState().reportError(error, true);
                            setError(error);
                        } else if (data.session) {
                            LogStore.getState().info(
                                "[Auth] Session restored for " +
                                    data.session.user.email,
                            );
                        }
                        setSession(data.session);
                        setLoading(false);
                    })
                    .catch((error) => {
                        console.error(
                            "Unhandled error in getSession promise:",
                            error,
                        );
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
                    },
                );

                // Return the unsubscribe function
                return () => {
                    if (
                        authListener &&
                        typeof authListener.subscription?.unsubscribe ===
                            "function"
                    ) {
                        authListener.subscription.unsubscribe();
                    }
                    // Reset initialization state if listener is torn down
                    // setInitialized(false);
                };
            },
        }),
        { name: "AuthStore" },
    ),
);

export { AuthStore };
