import { expoGoGoogleClientId } from "@/app/config/constants";
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";
import { Session, User, AuthChangeEvent } from "@supabase/supabase-js";
import * as authFunctions from "@/app/utils/supabase/auth";

// Types
interface SessionState {
    session: Session | null;
    user: User | null;

    isLoading: boolean;
    isSigningIn: boolean;
    isSigningOut: boolean;
    isInitialized: boolean;

    error: string | null;

    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
    refreshSession: () => Promise<Session | null>;
    initializeAuth: () => Promise<void>;
    clearError: () => void;

    setSession: (session: Session | null) => void;
    setLoading: (loading: boolean) => void;
    setError: (error: string | null) => void;
    setInitialized: (initialized: boolean) => void;
}



// Create the store with persistence
export const useSessionStore = create<SessionState>()(
    devtools(
        persist(
            (set, get) => ({
                // Initial state
                session: null,
                user: null,
                isLoading: false,
                isSigningIn: false,
                isSigningOut: false,
                isInitialized: false,
                error: null,

                // Actions
                signInWithGoogle: async () => {
                    const { setError } = get();

                    try {
                        set({ isSigningIn: true, error: null });
                        setError(null);

                        await authFunctions.signInWithGoogle();
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
                        console.error("Google sign-in failed:", errorMessage);
                        setError(errorMessage);
                    } finally {
                        set({ isSigningIn: false });
                    }
                },

                signOut: async () => {
                    const { setError } = get();

                    try {
                        set({ isSigningOut: true, error: null });

                        await authFunctions.signOut();

                        // Clear local state
                        set({
                            session: null,
                            user: null,
                            error: null,
                        });
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : "Sign out failed";
                        console.error("Sign out failed:", errorMessage);
                        setError(errorMessage);
                    } finally {
                        set({ isSigningOut: false });
                    }
                },

                refreshSession: async () => {
                    const { setError } = get();

                    try {
                        set({ isLoading: true, error: null });

                        const session = await authFunctions.refreshSession();

                        // Session will be updated via the auth state change listener
                        return session;
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : "Session refresh failed";
                        console.error("Session refresh failed:", errorMessage);
                        setError(errorMessage);
                        return null;
                    } finally {
                        set({ isLoading: false });
                    }
                },

                initializeAuth: async () => {
                    const { setError, setSession, setInitialized, isInitialized } = get();

                    try {
                        if (isInitialized) {
                            return;
                        }
                        set({ isLoading: true, error: null });

                        const authStateChangeHandler = (event: AuthChangeEvent, session: Session | null) => {
                            switch (event) {
                                case "SIGNED_IN":
                                case "TOKEN_REFRESHED":
                                    setSession(session);
                                    break;
                                case "SIGNED_OUT":
                                    setSession(null);
                                    break;
                                case "PASSWORD_RECOVERY":
                                case "USER_UPDATED":
                                    setSession(session);
                                    break;
                                default:
                                    break;
                            }
                        };

                        // Initialize auth and get initial session
                        const { session, listener } = await authFunctions.initializeAuth(authStateChangeHandler);

                        // Set initial session
                        setSession(session);

                        setInitialized(true);
                    } catch (error) {
                        const errorMessage = error instanceof Error ? error.message : "Auth initialization failed";
                        console.error("Auth initialization failed:", errorMessage);
                        setError(errorMessage);
                    } finally {
                        set({ isLoading: false });
                    }
                },

                clearError: () => {
                    set({ error: null });
                },

                // Internal setters
                setSession: (session) => {
                    set({
                        session,
                        user: session?.user ?? null,
                        error: null,
                    });
                },

                setLoading: (loading) => {
                    set({ isLoading: loading });
                },

                setError: (error) => {
                    set({ error, isLoading: false });
                },

                setInitialized: (initialized) => {
                    set({ isInitialized: initialized });
                },
            }),
            {
                name: "zorgo-pos-session", // unique name for storage key
                partialize: (state) => ({
                    session: state.session,
                    user: state.user,
                    isInitialized: state.isInitialized,
                }),
                onRehydrateStorage: (state) => {
                    console.log("Rehydrating session store...");
                    return (state, error) => {
                        if (error) {
                            console.error("Failed to rehydrate session store:", error);
                        } else {
                            console.log("Session store rehydrated successfully");
                            // Reinitialize auth listeners after rehydration
                            if (state?.session) {
                                state.initializeAuth();
                            }
                        }
                    };
                },
            }
        ),
        {
            name: "SessionStore",
        }
    )
);

// Selectors for better performance
export const useSession = () => useSessionStore((state) => state.session);
export const useUser = () => useSessionStore((state) => state.user);
export const useAuthLoading = () => useSessionStore((state) => ({
    isLoading: state.isLoading,
    isSigningIn: state.isSigningIn,
    isSigningOut: state.isSigningOut,
}));
export const useAuthError = () => useSessionStore((state) => state.error);
export const useIsAuthenticated = () => useSessionStore((state) => !!state.session);

// Auth actions
export const useAuthActions = () => useSessionStore((state) => ({
    signInWithGoogle: state.signInWithGoogle,
    signOut: state.signOut,
    refreshSession: state.refreshSession,
    initializeAuth: state.initializeAuth,
    clearError: state.clearError,
}));

export default useSessionStore;