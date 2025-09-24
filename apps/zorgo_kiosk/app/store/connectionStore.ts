import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import type { ConnectionStatus, ConnectionType } from '../types/kiosk';

interface ConnectionState {
  connectionStatus: ConnectionStatus;
  isReconnecting: boolean;
  reconnectionProgress: number;
  failedConnections: ConnectionType[];
}

interface ConnectionActions {
  setConnectionStatus: (status: ConnectionStatus) => void;
  setConnectionState: (connectionType: ConnectionType, isConnected: boolean) => void;
  setReconnecting: (isReconnecting: boolean, progress?: number) => void;
  setReconnectionProgress: (progress: number) => void;
  setFailedConnections: (connections: ConnectionType[]) => void;
  isFullyConnected: () => boolean;
  getConnectionStatus: () => ConnectionStatus;
}

type ConnectionStore = ConnectionState & ConnectionActions;

const initialConnectionStatus: ConnectionStatus = {
  internet: false,
  database: false,
  zorgotechApi: false,
  stripeReader: false,
  lastChecked: new Date(),
};

const initialState: ConnectionState = {
  connectionStatus: initialConnectionStatus,
  isReconnecting: false,
  reconnectionProgress: 0,
  failedConnections: [],
};

export const useConnectionStore = create<ConnectionStore>()(
  devtools(
    (set, get) => ({
      ...initialState,

      setConnectionStatus: (status: ConnectionStatus) => {
        const failedConnections = (Object.keys(status) as Array<keyof ConnectionStatus>)
          .filter((key) => key !== 'lastChecked' && !status[key]) as ConnectionType[];

        set(
          {
            connectionStatus: status,
            failedConnections,
            isReconnecting: failedConnections.length > 0 ? get().isReconnecting : false,
          },
          false,
          'setConnectionStatus'
        );
      },

      setConnectionState: (connectionType: ConnectionType, isConnected: boolean) => {
        const currentStatus = get().connectionStatus;
        const newStatus = {
          ...currentStatus,
          [connectionType]: isConnected,
          lastChecked: new Date(),
        };

        get().setConnectionStatus(newStatus);
      },

      setReconnecting: (isReconnecting: boolean, progress = 0) => {
        set(
          {
            isReconnecting,
            reconnectionProgress: progress,
          },
          false,
          'setReconnecting'
        );
      },

      setReconnectionProgress: (progress: number) => {
        set(
          {
            reconnectionProgress: Math.min(100, Math.max(0, progress)),
          },
          false,
          'setReconnectionProgress'
        );
      },

      setFailedConnections: (connections: ConnectionType[]) => {
        set(
          {
            failedConnections: connections,
          },
          false,
          'setFailedConnections'
        );
      },

      isFullyConnected: () => {
        const { connectionStatus } = get();
        return connectionStatus.internet &&
               connectionStatus.database &&
               connectionStatus.zorgotechApi &&
               connectionStatus.stripeReader;
      },

      getConnectionStatus: () => {
        return get().connectionStatus;
      },
    }),
    { name: 'connection-store' }
  )
);