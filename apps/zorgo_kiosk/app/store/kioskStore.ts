import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { KioskStatus, ComponentStatus, KioskSettings, KioskError } from '../types/kiosk';

interface KioskState {
  kioskStatus: KioskStatus | null;
  componentStatus: ComponentStatus;
  kioskSettings: KioskSettings | null;
  isInitialized: boolean;
  isOperational: boolean;
  lastError: KioskError | null;
  maintenanceMode: boolean;
}

interface KioskActions {
  setKioskStatus: (status: KioskStatus) => void;
  setComponentStatus: (components: ComponentStatus) => void;
  setComponentState: (component: keyof ComponentStatus, status: boolean) => void;
  setKioskSettings: (settings: KioskSettings) => void;
  setInitialized: (initialized: boolean) => void;
  setOperational: (operational: boolean) => void;
  setMaintenanceMode: (maintenance: boolean) => void;
  setLastError: (error: KioskError | null) => void;
  clearError: () => void;
  getKioskStatus: () => KioskStatus | null;
  getKioskSettings: () => KioskSettings | null;
}

type KioskStore = KioskState & KioskActions;

const initialComponentStatus: ComponentStatus = {
  restaurantData: false,
  authentication: false,
  inactivityManager: false,
  connectionMonitor: false,
  remoteManagement: false,
};

const initialState: KioskState = {
  kioskStatus: null,
  componentStatus: initialComponentStatus,
  kioskSettings: null,
  isInitialized: false,
  isOperational: false,
  lastError: null,
  maintenanceMode: false,
};

export const useKioskStore = create<KioskStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      setKioskStatus: (status: KioskStatus) => {
        set(
          {
            kioskStatus: status,
            isOperational: status.isOperational,
            maintenanceMode: status.maintenanceMode,
          },
          false,
          'setKioskStatus'
        );
      },

      setComponentStatus: (components: ComponentStatus) => {
        const allReady = Object.values(components).every(status => status);
        set(
          {
            componentStatus: components,
            isInitialized: allReady,
          },
          false,
          'setComponentStatus'
        );
      },

      setComponentState: (component: keyof ComponentStatus, status: boolean) => {
        const currentComponents = get().componentStatus;
        const newComponents = {
          ...currentComponents,
          [component]: status,
        };

        get().setComponentStatus(newComponents);
      },

      setKioskSettings: (settings: KioskSettings) => {
        set(
          {
            kioskSettings: settings,
            maintenanceMode: !settings.isActive,
          },
          false,
          'setKioskSettings'
        );
      },

      setInitialized: (initialized: boolean) => {
        set(
          {
            isInitialized: initialized,
          },
          false,
          'setInitialized'
        );
      },

      setOperational: (operational: boolean) => {
        set(
          {
            isOperational: operational,
          },
          false,
          'setOperational'
        );
      },

      setMaintenanceMode: (maintenance: boolean) => {
        set(
          {
            maintenanceMode: maintenance,
          },
          false,
          'setMaintenanceMode'
        );
      },

      setLastError: (error: KioskError | null) => {
        set(
          {
            lastError: error,
          },
          false,
          'setLastError'
        );
      },

      clearError: () => {
        set(
          {
            lastError: null,
          },
          false,
          'clearError'
        );
      },

      getKioskStatus: () => {
        return get().kioskStatus;
      },

      getKioskSettings: () => {
        return get().kioskSettings;
      },
    }),
    { name: 'kiosk-store' }
  )
);