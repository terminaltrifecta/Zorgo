import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Session, User } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  error: Error | null;
  isInitialized: boolean; // To track if the auth listener has been initialized
  setSession: (session: Session | null) => void;
  setUser: (user: User | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: Error | null) => void;
  clearAuth: () => void;
  setInitialized: (initialized: boolean) => void;
}

const useAuthStore = create<AuthState>()(
  devtools(
    (set, get) => ({
      session: null,
      user: null,
      loading: false,
      error: null,
      isInitialized: false,
      setSession: (session) => set({ session, user: session?.user ?? null, loading: false, error: null }),
      setUser: (user) => set({ user }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error, loading: false }),
      clearAuth: () => set({ session: null, user: null, loading: false, error: null }),
      setInitialized: (initialized) => set({ isInitialized: initialized }),
    }),
    { name: 'AuthStore' }
  )
);

export default useAuthStore; 