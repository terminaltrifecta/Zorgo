import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { AuthData } from '../types/kiosk';

interface AuthState {
  authData: AuthData | null;
  isAuthenticated: boolean;
  isSetupComplete: boolean;
  isLoading: boolean;
  lastLoginTime: Date | null;
}

interface AuthActions {
  setAuthData: (data: AuthData) => void;
  setAuthenticated: (authenticated: boolean) => void;
  setSetupComplete: (complete: boolean) => void;
  setLoading: (loading: boolean) => void;
  clearAuth: () => void;
  getAuthData: () => AuthData | null;
  getAccessToken: () => string | null;
  isTokenValid: () => boolean;
}

type AuthStore = AuthState & AuthActions;

const initialState: AuthState = {
  authData: null,
  isAuthenticated: false,
  isSetupComplete: false,
  isLoading: false,
  lastLoginTime: null,
};

export const useAuthStore = create<AuthStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      setAuthData: (data: AuthData) => {
        const now = new Date();
        const expiresAt = new Date(data.expiresAt);
        const isValid = now < expiresAt;

        set(
          {
            authData: data,
            isAuthenticated: isValid,
            isSetupComplete: data.setupComplete,
            lastLoginTime: data.lastLogin,
            isLoading: false,
          },
          false,
          'setAuthData'
        );
      },

      setAuthenticated: (authenticated: boolean) => {
        set(
          {
            isAuthenticated: authenticated,
          },
          false,
          'setAuthenticated'
        );
      },

      setSetupComplete: (complete: boolean) => {
        set(
          {
            isSetupComplete: complete,
          },
          false,
          'setSetupComplete'
        );

        // Also update authData if it exists
        const currentAuthData = get().authData;
        if (currentAuthData) {
          set(
            {
              authData: {
                ...currentAuthData,
                setupComplete: complete,
              },
            },
            false,
            'updateSetupComplete'
          );
        }
      },

      setLoading: (loading: boolean) => {
        set(
          {
            isLoading: loading,
          },
          false,
          'setLoading'
        );
      },

      clearAuth: () => {
        set(initialState, false, 'clearAuth');
      },

      getAuthData: () => {
        return get().authData;
      },

      getAccessToken: () => {
        const authData = get().authData;
        if (!authData || !get().isTokenValid()) {
          return null;
        }
        return authData.accessToken;
      },

      isTokenValid: () => {
        const authData = get().authData;
        if (!authData) return false;

        const now = new Date();
        const expiresAt = new Date(authData.expiresAt);
        return now < expiresAt;
      },
    }),
    { name: 'auth-store' }
  )
);