import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { Session, User } from '@supabase/supabase-js';
import { getUserFranchiseInfo, type UserFranchiseInfo } from '@/utils/async-utils';

interface AuthState {
  session: Session | null;
  user: User | null;
  franchiseInfo: UserFranchiseInfo | null;
  loading: boolean;
  error: Error | null;
  isInitialized: boolean; // To track if the auth listener has been initialized
  setSession: (session: Session | null) => void;
  setUser: (user: User | null) => void;
  setFranchiseInfo: (franchiseInfo: UserFranchiseInfo | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: Error | null) => void;
  clearAuth: () => void;
  setInitialized: (initialized: boolean) => void;
  loadFranchiseInfo: () => Promise<void>;
}

const useAuthStore = create<AuthState>()(
  devtools(
    (set, get) => ({
      session: null,
      user: null,
      franchiseInfo: null,
      loading: false,
      error: null,
      isInitialized: false,
      setSession: (session) => {
        set({ session, user: session?.user ?? null, loading: false, error: null });
        // Load franchise info when session is set
        if (session?.user) {
          get().loadFranchiseInfo();
        } else {
          set({ franchiseInfo: null });
        }
      },
      setUser: (user) => set({ user }),
      setFranchiseInfo: (franchiseInfo) => set({ franchiseInfo }),
      setLoading: (loading) => set({ loading }),
      setError: (error) => set({ error, loading: false }),
      clearAuth: () => set({ session: null, user: null, franchiseInfo: null, loading: false, error: null }),
      setInitialized: (initialized) => set({ isInitialized: initialized }),
      loadFranchiseInfo: async () => {
        const { user } = get();
        if (!user) {
          return;
        }

        try {
          const franchiseInfo = await getUserFranchiseInfo(user.id);
          set({ franchiseInfo });
        } catch (error) {
          console.error('Failed to load franchise info:', error);
          set({ error: error as Error });
        }
      },
    }),
    { name: 'AuthStore' }
  )
);

export default useAuthStore; 