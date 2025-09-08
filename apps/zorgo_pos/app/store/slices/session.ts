import { create } from "zustand";
import { User, Session } from "@supabase/supabase-js";

// Types for the session store
interface SessionState {
    // Session data
    session: Session | null;
    user: User | null;

    // Loading states
    is_loading: boolean;
    is_authenticating: boolean;

    // Error handling
    error: string | null;

    // Actions
    set_session: (session: Session | null) => void;
    set_user: (user: User | null) => void;
    set_loading: (loading: boolean) => void;
    set_authenticating: (authenticating: boolean) => void;
    set_error: (error: string | null) => void;

    // Auth actions
    login: (email: string, password: string) => Promise<void>;
    logout: () => Promise<void>;
    signUp: (email: string, password: string) => Promise<void>;
    resetPassword: (email: string) => Promise<void>;

    // Utility getters
    isLoggedIn: () => boolean;
    clearError: () => void;
    clearSession: () => void;
}

const useSessionStore = create<SessionState>((set, get) => ({
    // Initial state
    session: null,
    user: null,
    is_loading: false,
    is_authenticating: false,
    error: null,

    // Setters
    set_session: (session) => set({ session }),
    set_user: (user) => set({ user }),
    set_loading: (loading) => set({ is_loading: loading }),
    set_authenticating: (authenticating) => set({ is_authenticating: authenticating }),
    set_error: (error) => set({ error }),

    // Auth actions
    login: async (email: string, password: string) => {
        set({ is_authenticating: true, error: null });

        try {
            // Import supabase client here to avoid circular dependencies
            const { supabase } = await import('../../lib/supabase');

            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password,
            });

            if (error) {
                set({ error: error.message, is_authenticating: false });
                return;
            }

            set({
                session: data.session,
                user: data.user,
                is_authenticating: false,
                error: null
            });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Login failed',
                is_authenticating: false
            });
        }
    },

    logout: async () => {
        set({ is_authenticating: true, error: null });

        try {
            const { supabase } = await import('../../lib/supabase');

            const { error } = await supabase.auth.signOut();

            if (error) {
                set({ error: error.message, is_authenticating: false });
                return;
            }

            set({
                session: null,
                user: null,
                is_authenticating: false,
                error: null
            });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Logout failed',
                is_authenticating: false
            });
        }
    },

    signUp: async (email: string, password: string) => {
        set({ is_authenticating: true, error: null });

        try {
            const { supabase } = await import('../../lib/supabase');

            const { data, error } = await supabase.auth.signUp({
                email,
                password,
            });

            if (error) {
                set({ error: error.message, is_authenticating: false });
                return;
            }

            set({
                session: data.session,
                user: data.user,
                is_authenticating: false,
                error: null
            });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Sign up failed',
                is_authenticating: false
            });
        }
    },

    resetPassword: async (email: string) => {
        set({ is_authenticating: true, error: null });

        try {
            const { supabase } = await import('../../lib/supabase');

            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
            });

            if (error) {
                set({ error: error.message, is_authenticating: false });
                return;
            }

            set({ is_authenticating: false, error: null });
        } catch (error) {
            set({
                error: error instanceof Error ? error.message : 'Password reset failed',
                is_authenticating: false
            });
        }
    },

    // Utility getters
    isLoggedIn: () => {
        const { session, user } = get();
        return !!(session && user);
    },

    clearError: () => set({ error: null }),

    clearSession: () => set({
        session: null,
        user: null,
        error: null
    }),
}));

export default useSessionStore;